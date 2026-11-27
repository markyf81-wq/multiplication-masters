// Administrator-only repair using each student's existing class password.
// Requires firebase-admin in an authorised administrator terminal. Never prints credentials.
const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const readline = require('node:readline/promises');
const projectId = process.argv.find(arg => arg.startsWith('--project='))?.slice(10);
const apply = process.argv.includes('--apply');
const missingOnly = process.argv.includes('--missing-only');
const emailArgument = process.argv.find(arg => arg.startsWith('--email='));
const targetEmail = emailArgument?.slice(8).trim().toLowerCase();
if (!projectId) throw new Error('Supply --project=YOUR_FIREBASE_PROJECT_ID. Preview is the default.');
if (emailArgument !== undefined && (!/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(targetEmail) || targetEmail.length > 254)) throw new Error('Supply a valid --email value.');
if (process.argv.slice(2).some(arg => !['--apply', '--missing-only'].includes(arg) && !arg.startsWith('--project=') && !arg.startsWith('--email='))) throw new Error('Use --project, optional --email, --missing-only and --apply. Global password setup has been removed.');
if (process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Remove emulator settings before provisioning real accounts.');
initializeApp({ projectId, credential: applicationDefault() });
const auth = getAuth(), db = getFirestore();
const normalise = value => String(value || '').trim().toLowerCase();
async function main() {
  const [profiles, approvals, classes] = await Promise.all([
    (targetEmail ? db.collection('students').where('email', '==', targetEmail) : db.collection('students')).get(), db.collection('teachers').get(), db.collection('classes').get(),
  ]);
  if (targetEmail && profiles.size > 1) throw new Error('Multiple profiles use this email. Resolve the conflict before provisioning.');
  const teacherEmails = new Set(approvals.docs.map(document => normalise(document.id)));
  const classRecords = new Map(classes.docs.map(document => [document.id, document.data()]));
  const keys = new Map(), candidates = [];
  const counts = { inactive: 0, teachers: 0, unassigned: 0, conflicts: 0, ready: 0, provisioned: 0, failed: 0 };
  for (const document of profiles.docs) {
    const profile = document.data(), email = normalise(profile.email);
    if (teacherEmails.has(email)) { counts.teachers++; continue; }
    if (profile.active === false || profile.deleting) { counts.inactive++; continue; }
    if (!profile.className) { counts.unassigned++; continue; }
    const classRecord = classRecords.get(profile.className);
    if (!classRecord?.loginKeyId || classRecord.deleting || classRecord.passwordUpdating) { counts.conflicts++; continue; }
    if (!keys.has(classRecord.loginKeyId)) keys.set(classRecord.loginKeyId, (await db.doc(`classPasswords/${classRecord.loginKeyId}`).get()).data());
    const key = keys.get(classRecord.loginKeyId);
    if (key?.classId !== profile.className || key?.accessId !== classRecord.accessId || typeof key?.password !== 'string' || key.password.length < 6) { counts.conflicts++; continue; }
    const enrolment = await db.collection('enrolments').doc(email).get();
    if (!enrolment.exists || !enrolment.data().active || enrolment.data().studentId !== document.id) { counts.conflicts++; continue; }
    let user;
    try { user = await auth.getUserByEmail(email); } catch (error) { if (error.code !== 'auth/user-not-found') throw error; }
    if (user?.disabled || (profile.ownerUid && profile.ownerUid !== user?.uid)) { counts.conflicts++; continue; }
    if (missingOnly && user && profile.ownerUid === user.uid && profile.loginKeyId === classRecord.loginKeyId
      && user.providerData.some(provider => provider.providerId === 'password')
      && (profile.passwordLoginReady || user.customClaims?.studentPasswordLogin)) { counts.ready++; continue; }
    candidates.push({ reference: document.ref, email, user, classId: profile.className, keyId: classRecord.loginKeyId, key });
  }
  console.log(`Eligible accounts: ${candidates.length}. Already ready: ${counts.ready}. Unassigned (cannot sign in): ${counts.unassigned}.`);
  console.log(`Skipped: ${counts.inactive} inactive, ${counts.teachers} teachers, ${counts.conflicts} setup conflicts.`);
  if (!apply || !candidates.length) { console.log('Preview complete. No records changed.'); return; }
  console.log('Each selected account will use its own class password. Existing UIDs, progress and Google passwords are preserved.');
  const input = readline.createInterface({ input: process.stdin, output: process.stdout });
  let confirmed;
  try { confirmed = await input.question('Type REPAIR to update these student logins: '); } finally { input.close(); }
  if (confirmed !== 'REPAIR') { console.log('Cancelled. Nothing changed.'); return; }
  for (const [index, candidate] of candidates.entries()) {
    try {
      const currentClass = await db.doc(`classes/${candidate.classId}`).get();
      if (!currentClass.exists || currentClass.data().loginKeyId !== candidate.keyId || currentClass.data().passwordUpdating) throw new Error('Class changed.');
      let user = candidate.user;
      if (!user) user = await auth.createUser({ email: candidate.email, password: candidate.key.password });
      await db.runTransaction(async transaction => {
        const [profile, enrolment, teacher] = await Promise.all([
          transaction.get(candidate.reference), transaction.get(db.doc(`enrolments/${candidate.email}`)), transaction.get(db.doc(`teachers/${candidate.email}`)),
        ]);
        if (teacher.exists || !profile.exists || profile.data().className !== candidate.classId || profile.data().active === false || profile.data().deleting
          || !enrolment.exists || !enrolment.data().active || enrolment.data().studentId !== candidate.reference.id
          || (profile.data().ownerUid && profile.data().ownerUid !== user.uid)) throw new Error('Profile changed.');
      });
      await auth.updateUser(user.uid, { password: candidate.key.password });
      await candidate.reference.update({ ownerUid: user.uid, passwordLoginReady: true, loginKeyId: candidate.keyId, loginValidAfter: Math.ceil(Date.now() / 1000) });
      counts.provisioned++;
      console.log(`Student ${index + 1}/${candidates.length}: repaired.`);
    } catch { counts.failed++; console.log(`Student ${index + 1}/${candidates.length}: administrator review required.`); }
  }
  console.log(`Finished: ${counts.provisioned} repaired, ${counts.failed} failed. No game records or medals changed.`);
  if (counts.failed || counts.conflicts) process.exitCode = 1;
}
main().catch(error => { console.error(error.code || 'setup/failed'); process.exitCode = 1; });
