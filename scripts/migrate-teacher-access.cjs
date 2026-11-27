// Administrator-only migration. Run in an authorised Cloud Shell with firebase-admin.
// Private email addresses are entered interactively and never written to this file.
const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const readline = require('node:readline/promises');
const projectId = process.argv.find(arg => arg.startsWith('--project='))?.slice(10);
const apply = process.argv.includes('--apply');
const inspectOnly = process.argv.includes('--inspect-only');
if (!projectId) throw new Error('Supply --project=YOUR_FIREBASE_PROJECT_ID. Preview is the default.');
if (process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Remove emulator settings before using this administrator script.');
initializeApp({ projectId, credential: applicationDefault() });
const db = getFirestore(), auth = getAuth();
const normalise = value => String(value || '').trim().toLowerCase();
const input = readline.createInterface({ input: process.stdin, output: process.stdout });
async function inspectStudent(email) {
  const [enrolment, profiles] = await Promise.all([
    db.collection('enrolments').doc(email).get(),
    db.collection('students').where('email', '==', email).get(),
  ]);
  let user;
  try { user = await auth.getUserByEmail(email); }
  catch (error) { if (error.code !== 'auth/user-not-found') throw error; }
  const profile = profiles.size === 1 ? profiles.docs[0] : null;
  const record = profile?.data();
  console.log(JSON.stringify({
    diagnostic: 'requested-student', profiles: profiles.size,
    enrolmentExists: enrolment.exists, enrolmentActive: enrolment.data()?.active === true,
    enrolmentMatches: !!profile && enrolment.data()?.studentId === profile.id,
    studentActive: !!record && record.active !== false && !record.deleting,
    assignedClass: !!record?.className,
    authExists: !!user, authDisabled: user?.disabled ?? null,
    passwordProvider: user?.providerData.some(provider => provider.providerId === 'password') ?? false,
    passwordClaim: user?.customClaims?.studentPasswordLogin === true,
    ownerMatches: !!user && record?.ownerUid === user.uid,
    ownerMissing: !!record && !record.ownerUid,
  }, null, 2));
}
async function main() {
  const inspectEmail = normalise(await input.question('Student email to diagnose (blank to skip): '));
  if (inspectEmail) await inspectStudent(inspectEmail);
  if (inspectOnly) return;
  const superEmail = normalise(await input.question('Existing teacher Google email to make super admin: '));
  if (!superEmail) throw new Error('A super admin email is required. Nothing changed.');
  const [teachers, classes] = await Promise.all([db.collection('teachers').get(), db.collection('classes').get()]);
  const target = teachers.docs.find(document => document.id === superEmail);
  if (!target || !target.data().enabled || target.data().deleting) throw new Error('The super admin must be an existing enabled teacher. Nothing changed.');
  const assignments = new Map(teachers.docs.map(document => [document.id, []]));
  for (const document of classes.docs) {
    const record = document.data();
    if (record.deleting || !record.teacherEmail) continue;
    if (!assignments.has(record.teacherEmail)) throw new Error('A class references a missing teacher. Resolve the assignment before migration.');
    assignments.get(record.teacherEmail).push(document.id);
  }
  if ([...assignments.values()].some(ids => ids.length > 1)) throw new Error('A teacher has multiple classes. Resolve assignments before migration. Nothing changed.');
  if (teachers.size > 400) throw new Error('Use a paginated migration for this larger teacher roster. Nothing changed.');
  console.log(`Preview: ${teachers.size} teacher approvals, ${classes.size} classes. Each teacher will have at most one class; teachers without an assignment start without a class.`);
  console.log('The selected teacher will become a super admin. Existing other super admins stay super admins. Student accounts, results and medals are unchanged.');
  if (!apply) { console.log('Preview only. No records changed.'); return; }
  if (await input.question('Type MIGRATE to apply these permission changes: ') !== 'MIGRATE') { console.log('Cancelled. Nothing changed.'); return; }
  await db.runTransaction(async transaction => {
    const liveTeachers = await transaction.get(db.collection('teachers'));
    const liveClasses = await transaction.get(db.collection('classes'));
    // Refuse to migrate a snapshot that changed while the administrator reviewed it.
    const unchanged = (before, after) => before.size === after.size && before.docs.every(document => {
      const current = after.docs.find(item => item.id === document.id);
      return current && current.updateTime.isEqual(document.updateTime);
    });
    if (!unchanged(teachers, liveTeachers) || !unchanged(classes, liveClasses)) throw new Error('Teacher/class records changed. Run the preview again.');
    for (const document of liveTeachers.docs) transaction.update(document.ref, {
      role: document.id === superEmail || document.data().role === 'superadmin' ? 'superadmin' : 'teacher',
      classId: assignments.get(document.id)[0] || null,
    });
  });
  console.log('Teacher role migration completed. Publish the matching Firestore rules and deploy the matching app.');
}
main().catch(error => { console.error(error.code || error.message); process.exitCode = 1; }).finally(() => input.close());
