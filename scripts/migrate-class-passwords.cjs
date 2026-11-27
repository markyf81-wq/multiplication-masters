// Administrator-only upgrade. No passwords, emails or account exports are printed.
const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { randomUUID } = require('node:crypto');
const readline = require('node:readline/promises');
const projectId = process.argv.find(arg => arg.startsWith('--project='))?.slice(10);
const apply = process.argv.includes('--apply');
if (!projectId) throw new Error('Supply --project=YOUR_FIREBASE_PROJECT_ID. Preview is the default.');
if (process.env.FIRESTORE_EMULATOR_HOST && !projectId.startsWith('demo-')) throw new Error('Use a demo project for emulator checks.');
initializeApp({ projectId, credential: applicationDefault() });
const db = getFirestore();
async function main() {
  const [classes, students, teachers, legacy] = await Promise.all([
    db.collection('classes').get(), db.collection('students').get(), db.collection('teachers').get(), db.doc('settings/studentLogin').get(),
  ]);
  if (classes.docs.some(document => document.data().deleting || document.data().passwordUpdating)) throw new Error('Finish class deletion/password changes before this migration.');
  const teacherEmails = new Set(teachers.docs.map(document => document.id));
  const beforeClasses = new Map(classes.docs.map(document => [document.id, document.data()]));
  for (const document of classes.docs) {
    const record = document.data();
    if (!!record.loginKeyId !== !!record.accessId) throw new Error('A class has incomplete password metadata. Administrator repair is required before migration.');
    if (record.loginKeyId) {
      const key = await db.doc(`classPasswords/${record.loginKeyId}`).get();
      if (!key.exists || key.data().classId !== document.id || key.data().accessId !== record.accessId
        || typeof key.data().password !== 'string' || key.data().password.length < 6 || key.data().password.length > 128) throw new Error('A class password configuration needs administrator repair before migration.');
    }
  }
  for (const document of students.docs.filter(item => !teacherEmails.has(item.data().email))) {
    const profile = document.data();
    if (profile.className && !beforeClasses.has(profile.className)) throw new Error('A student references a missing class. Resolve it before migration.');
    if (profile.loginKeyId) {
      const key = await db.doc(`classPasswords/${profile.loginKeyId}`).get();
      if (!key.exists || (profile.className && beforeClasses.get(profile.className).loginKeyId !== profile.loginKeyId)) throw new Error('A student credential reference needs administrator repair before migration.');
    }
  }
  const newClasses = new Map();
  for (const document of classes.docs) if (!document.data().loginKeyId || !document.data().accessId) newClasses.set(document.id, { ...document.data(), accessId: randomUUID(), loginKeyId: randomUUID(), pendingLoginKeyId: null, passwordUpdating: false });
  const profiles = students.docs.filter(document => !teacherEmails.has(document.data().email) && !document.data().loginKeyId);
  if (profiles.some(document => document.data().className && !beforeClasses.has(document.data().className))) throw new Error('A student references a missing class. Resolve it before migration.');
  const unassigned = profiles.some(document => !document.data().className);
  const recoveryId = unassigned ? randomUUID() : null;
  if ((newClasses.size || unassigned) && (typeof legacy.data()?.password !== 'string' || legacy.data().password.length < 6 || legacy.data().password.length > 128)) throw new Error('The legacy password configuration is missing or invalid. Administrator repair is required; no records changed.');
  const writes = teachers.size + newClasses.size * 2 + profiles.length + (unassigned ? 1 : 0) + (legacy.exists ? 1 : 0);
  if (writes > 450) throw new Error('This larger installation needs a paginated migration. No records changed.');
  console.log(`Preview: ${classes.size} classes, ${profiles.length} student credential references, ${teachers.size} teacher assignments.`);
  console.log('Existing assigned students retain their passwords. Each class receives its own private password configuration.');
  console.log('Unassigned students keep their records and can sign in only after a super admin assigns them to a class. The global password setting will be removed.');
  if (!apply) { console.log('Preview only. No records changed.'); return; }
  const input = readline.createInterface({ input: process.stdin, output: process.stdout });
  let confirmed;
  try { confirmed = await input.question('Type MIGRATE to apply this upgrade: '); } finally { input.close(); }
  if (confirmed !== 'MIGRATE') { console.log('Cancelled. Nothing changed.'); return; }
  await db.runTransaction(async transaction => {
    const [liveClasses, liveStudents, liveTeachers, liveLegacy] = await Promise.all([
      transaction.get(db.collection('classes')), transaction.get(db.collection('students')), transaction.get(db.collection('teachers')), transaction.get(db.doc('settings/studentLogin')),
    ]);
    const same = (before, after) => before.size === after.size && before.docs.every(document => after.docs.some(item => item.id === document.id && item.updateTime.isEqual(document.updateTime)));
    if (!same(classes, liveClasses) || !same(students, liveStudents) || !same(teachers, liveTeachers)
      || legacy.exists !== liveLegacy.exists || (legacy.exists && !legacy.updateTime.isEqual(liveLegacy.updateTime))) throw new Error('Records changed during review. Run the preview again.');
    const now = new Date().toISOString();
    for (const [id, record] of newClasses) {
      transaction.set(db.doc(`classPasswords/${record.loginKeyId}`), { classId: id, accessId: record.accessId, password: liveLegacy.data().password, createdAt: now });
      transaction.update(db.doc(`classes/${id}`), { accessId: record.accessId, loginKeyId: record.loginKeyId, pendingLoginKeyId: null, passwordUpdating: false });
    }
    // A private recovery version preserves the existing UID when an Unassigned student is later moved.
    // It is never a login default, is readable only by super admins, and cannot admit an Unassigned student.
    if (unassigned) transaction.set(db.doc(`classPasswords/${recoveryId}`), { classId: null, accessId: null, password: liveLegacy.data().password, createdAt: now });
    for (const document of profiles) {
      const classId = document.data().className;
      const keyId = classId ? (newClasses.get(classId) || beforeClasses.get(classId)).loginKeyId : recoveryId;
      transaction.update(document.ref, { loginKeyId: keyId });
    }
    for (const document of teachers.docs) transaction.update(document.ref, { classId: null, classIds: classes.docs.filter(item => item.data().teacherEmail === document.id).map(item => item.id) });
    if (liveLegacy.exists) transaction.delete(liveLegacy.ref);
  });
  console.log('Class password migration completed. No Authentication passwords, game records or medals changed. Publish the matching rules and app.');
}
main().catch(error => { console.error(error.code || error.message); process.exitCode = 1; });
