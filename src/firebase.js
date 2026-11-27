import { firebaseConfig } from "../config.js";
import { gameStats, GAME_PAGE_SIZE } from "./game.js";
import { createStudentLoginManager } from "./student-logins.js";

let auth, db, authApi, dataApi, firebaseAppApi;
let provisionLogin = null;
const loginKeys = new Map();
let approvedTeacherUid = null;
let teacherApproval = null;
let studentSessionUid = null;
let sessionProvider = null;
const gameCursors = new WeakMap();

export async function connect() {
  const [appApi, authentication, database] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js"),
    import("https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js"),
  ]);
  firebaseAppApi = appApi;
  authApi = authentication;
  dataApi = database;
  const app = appApi.getApps().length ? appApi.getApp() : appApi.initializeApp(firebaseConfig);
  auth = authApi.getAuth(app);
  db = dataApi.getFirestore(app);
  await auth.authStateReady();
  await readSession(auth.currentUser);
  return auth.currentUser;
}

async function readSession(user) {
  studentSessionUid = null;
  sessionProvider = null;
  approvedTeacherUid = null;
  teacherApproval = null;
  loginKeys.clear();
  if (!user) return;
  const token = await authApi.getIdTokenResult(user);
  sessionProvider = token.signInProvider;
  if ((sessionProvider === "google.com" && user.emailVerified)
    || sessionProvider === "password") studentSessionUid = user.uid;
}

export async function login() {
  const provider = new authApi.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const user = (await authApi.signInWithPopup(auth, provider)).user;
  await readSession(user);
  return user;
}

export async function loginPassword(address, password) {
  const user = (await authApi.signInWithEmailAndPassword(auth, normaliseEmail(address), password)).user;
  await readSession(user);
  return user;
}

export async function logout() { loginKeys.clear(); teacherApproval = null; approvedTeacherUid = null; studentSessionUid = null; sessionProvider = null; await authApi.signOut(auth); }

export function signedInAs(uid) { return !!uid && auth?.currentUser?.uid === uid && studentSessionUid === uid; }

function normaliseEmail(address) {
  const email = address.trim().toLowerCase();
  if (!/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(email) || email.length > 254) throw new Error("Enter a valid email address.");
  return email;
}

export async function isTeacher(user) {
  if (sessionProvider !== "google.com" || !user.email || !user.emailVerified) { approvedTeacherUid = null; teacherApproval = null; return false; }
  const approval = await dataApi.getDocFromServer(dataApi.doc(db, "teachers", normaliseEmail(user.email)));
  const approved = approval.exists() && approval.data().enabled === true && !approval.data().deleting;
  teacherApproval = approved ? approval.data() : null;
  approvedTeacherUid = approved ? user.uid : null;
  return approved;
}

function classIdsFor(approval) {
  const ids = Array.isArray(approval?.classIds) ? approval.classIds : approval?.classId ? [approval.classId] : [];
  return [...new Set(ids.filter(id => typeof id === "string" && id))];
}

export function teacherAccess() { return teacherApproval ? { role: teacherApproval.role || "teacher", classIds: classIdsFor(teacherApproval) } : null; }

function requireSuperAdmin() {
  requireApprovedTeacher();
  if (teacherApproval?.role !== "superadmin") throw new Error("Only a super admin can manage other classes and teachers.");
}

function requireOwnClass(className) {
  requireApprovedTeacher();
  if (teacherApproval?.role === "superadmin") return;
  const classIds = classIdsFor(teacherApproval);
  if (!classIds.length) throw new Error("Create and name a class before adding students.");
  if (!classIds.includes(className)) throw new Error("You can only manage your assigned classes. Ask a super admin to move this student.");
}

function requireManagedStudent(profile) {
  requireOwnClass(profile.className);
  if (teacherApproval?.role !== "superadmin" && (profile.classNames?.length !== 1 || profile.classNames[0] !== profile.className)) throw new Error("A super admin must manage students with other class memberships.");
}

export async function teacherMedals() {
  requireApprovedTeacher();
  const snapshot = await dataApi.getDocFromServer(dataApi.doc(db, "teacherRewards", normaliseEmail(auth.currentUser.email)));
  return snapshot.exists() ? snapshot.data().medals : [];
}

export async function awardTeacherMedal(table) {
  requireApprovedTeacher();
  if (!Number.isInteger(table) || table < 1 || table > 12) throw new Error("Choose a valid times table.");
  const reference = dataApi.doc(db, "teacherRewards", normaliseEmail(auth.currentUser.email));
  return dataApi.runTransaction(db, async transaction => {
    const snapshot = await transaction.get(reference);
    const medals = [...new Set([...(snapshot.data()?.medals || []), table])].sort((first, second) => first - second);
    if (!snapshot.exists() || medals.length !== snapshot.data().medals.length) transaction.set(reference, { ownerUid: auth.currentUser.uid, medals });
    return medals;
  });
}

export async function listTeachers(after = null) {
  requireSuperAdmin();
  const constraints = [dataApi.orderBy("email")];
  if (after) constraints.push(dataApi.startAfter(after));
  constraints.push(dataApi.limit(100));
  const snapshot = await dataApi.getDocsFromServer(dataApi.query(dataApi.collection(db, "teachers"), ...constraints));
  return {
    teachers: snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })),
    cursor: snapshot.docs.at(-1) || null, more: snapshot.size === 100,
  };
}

export async function setTeacherAccess(address, enabled) {
  requireSuperAdmin();
  const email = normaliseEmail(address);
  if (email === auth.currentUser.email?.toLowerCase()) throw new Error("You can’t change your own teacher access. Ask another teacher if you need help.");
  const reference = dataApi.doc(db, "teachers", email);
  await dataApi.runTransaction(db, async transaction => {
    const existing = await transaction.get(reference);
    const now = new Date().toISOString();
    if (!existing.exists() && !enabled) throw new Error("This teacher account hasn’t been added yet.");
    if (existing.data()?.deleting) throw new Error("Deletion has started for this teacher. Finish deleting their access first.");
    if (existing.exists() && existing.data().enabled === enabled) return;
    if (existing.exists()) transaction.update(reference, { enabled, updatedAt: now, updatedByUid: auth.currentUser.uid });
    else transaction.set(reference, {
      email, enabled: true, role: "teacher", classId: null, classIds: [], createdAt: now, invitedByUid: auth.currentUser.uid,
      updatedAt: now, updatedByUid: auth.currentUser.uid,
    });
  });
}

export async function getStudent(id) {
  const snapshot = await dataApi.getDocFromServer(dataApi.doc(db, "students", id));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data(), cloud: true } : null;
}

export function watchStudentAccess(user, studentId, onRevoked) {
  return dataApi.onSnapshot(dataApi.doc(db, "enrolments", normaliseEmail(user.email)), snapshot => {
    if (snapshot.metadata.fromCache) return;
    if (!snapshot.exists() || !snapshot.data().active || snapshot.data().studentId !== studentId) onRevoked();
  }, error => {
    if (["permission-denied", "unauthenticated"].includes(error.code)) onRevoked();
  });
}

function requireApprovedTeacher() {
  if (!auth.currentUser || approvedTeacherUid !== auth.currentUser.uid) throw new Error("Sign in with an approved teacher Google account.");
}

export async function setStudentEnabled(studentId, enabled) {
  requireApprovedTeacher();
  const reference = dataApi.doc(db, "students", studentId);
  return dataApi.runTransaction(db, async transaction => {
    const profile = await transaction.get(reference);
    if (!profile.exists()) throw new Error("This student has already been deleted. Refresh the roster.");
    if (profile.data().deleting) throw new Error("Deletion has started for this student. Finish deleting their records.");
    requireManagedStudent(profile.data());
    const enrolmentRef = dataApi.doc(db, "enrolments", profile.data().email);
    const enrolment = await transaction.get(enrolmentRef);
    if (!enrolment.exists() || enrolment.data().studentId !== studentId) throw new Error("This student’s enrolment needs the project administrator’s help.");
    if (profile.data().active !== enabled || enrolment.data().active !== enabled) {
      transaction.update(reference, { active: enabled });
      transaction.update(enrolmentRef, { active: enabled });
    }
    return { id: profile.id, ...profile.data(), active: enabled, cloud: true };
  });
}

export async function deleteStudent(studentId, onProgress = () => {}) {
  requireApprovedTeacher();
  const reference = dataApi.doc(db, "students", studentId);
  // Block access and re-imports before removing history. Keep this marker if interrupted.
  const exists = await dataApi.runTransaction(db, async transaction => {
    const profile = await transaction.get(reference);
    if (!profile.exists()) return false;
    requireManagedStudent(profile.data());
    const enrolmentRef = dataApi.doc(db, "enrolments", profile.data().email);
    const enrolment = await transaction.get(enrolmentRef);
    if (enrolment.exists() && enrolment.data().studentId !== studentId) throw new Error("This student’s enrolment needs the project administrator’s help.");
    transaction.update(reference, { active: false, deleting: true });
    if (enrolment.exists()) transaction.update(enrolmentRef, { active: false });
    return true;
  });
  if (!exists) return;
  onProgress("Deleting game results…");
  let removed = 0;
  while (true) {
    // Query the entire history in small batches, rather than the reports' latest 100.
    const games = await dataApi.getDocsFromServer(dataApi.query(dataApi.collection(reference, "games"), dataApi.limit(100)));
    if (games.empty) break;
    const batch = dataApi.writeBatch(db);
    games.docs.forEach(game => batch.delete(game.ref));
    await batch.commit();
    removed += games.size;
    onProgress(`${removed} game result${removed === 1 ? "" : "s"} deleted…`);
  }
  onProgress("Deleting student profile and enrolment…");
  await dataApi.runTransaction(db, async transaction => {
    const profile = await transaction.get(reference);
    if (!profile.exists()) return;
    if (!profile.data().deleting || profile.data().active !== false) throw new Error("Deletion could not be confirmed. Please retry.");
    requireManagedStudent(profile.data());
    const enrolmentRef = dataApi.doc(db, "enrolments", profile.data().email);
    const enrolment = await transaction.get(enrolmentRef);
    if (enrolment.exists() && enrolment.data().studentId !== studentId) throw new Error("This student’s enrolment needs the project administrator’s help.");
    if (enrolment.exists()) transaction.delete(enrolmentRef);
    transaction.delete(reference);
  });
}

function validateClassPassword(password) {
  if (typeof password !== "string" || password.length < 6) throw new Error("Firebase requires a password with at least 6 characters.");
  if (password.length > 128) throw new Error("Use a class password up to 128 characters.");
}

async function getLoginKey(id) {
  requireApprovedTeacher();
  if (!id) throw new Error("This student needs the project administrator's class-password migration before their login can be changed.");
  if (!loginKeys.has(id)) {
    const snapshot = await dataApi.getDocFromServer(dataApi.doc(db, "classPasswords", id));
    if (!snapshot.exists()) throw new Error("The class password is not configured. Ask the project administrator for help.");
    validateClassPassword(snapshot.data().password);
    if (loginKeys.size >= 128) loginKeys.delete(loginKeys.keys().next().value);
    loginKeys.set(id, { id, ...snapshot.data() });
  }
  return loginKeys.get(id);
}

export async function classPasswordFor(record) {
  requireOwnClass(record.id);
  const id = record.pendingLoginKeyId || record.loginKeyId;
  if (!id) return null;
  const key = await getLoginKey(id);
  if (key.classId !== record.id || key.accessId !== record.accessId) throw new Error("Class password unavailable. Refresh the class list.");
  return key.password;
}

async function getClassLogin(classId) {
  requireOwnClass(classId);
  const snapshot = await dataApi.getDocFromServer(dataApi.doc(db, "classes", classId));
  if (!snapshot.exists() || snapshot.data().deleting) throw new Error("Choose an available class.");
  const record = snapshot.data();
  if (record.passwordUpdating) throw new Error("Finish this class's password change before adding or moving students.");
  if (!record.accessId || !record.loginKeyId) throw new Error("Set up the class password before adding students.");
  const key = await getLoginKey(record.loginKeyId);
  if (key.classId !== classId || key.accessId !== record.accessId) throw new Error("The class password needs administrator review.");
  return { ...record, key };
}

async function updateLogin(email, target, profile = null, create = false) {
  requireApprovedTeacher();
  const source = profile?.loginKeyId ? await getLoginKey(profile.loginKeyId) : null;
  if (!provisionLogin) provisionLogin = createStudentLoginManager({ authApi, appApi: firebaseAppApi, config: firebaseConfig,
    actorUid: () => auth.currentUser?.uid === approvedTeacherUid ? approvedTeacherUid : null });
  return provisionLogin({ email, password: target.password, candidates: source ? [source.password] : [], ownerUid: profile?.ownerUid, create,
    recover: async () => {
      // Only read historical class keys when recovering an interrupted enrolment.
      const snapshot = await dataApi.getDocsFromServer(dataApi.query(dataApi.collection(db, "classPasswords"),
        dataApi.where("classId", "==", target.classId), dataApi.where("accessId", "==", target.accessId)));
      return snapshot.docs.map(document => document.data().password);
    },
  });
}

async function waitForLoginReady(profile) {
  const delay = Math.max(0, (profile.loginValidAfter || 0) * 1000 - Date.now());
  if (delay) await new Promise(resolve => setTimeout(resolve, delay));
  return profile;
}

export async function enrolStudent(nickname, className, address) {
  requireApprovedTeacher();
  className = normaliseClassName(className);
  if (!className) throw new Error("Choose a class before adding a student.");
  requireOwnClass(className);
  const email = normaliseEmail(address);
  if (email === auth.currentUser.email?.toLowerCase()) throw new Error("Use a student email. Your teacher account uses Google sign-in.");
  nickname = nickname.trim();
  if (!nickname || nickname.length > 32) throw new Error("Enter a student name up to 32 characters.");
  const enrolmentRef = dataApi.doc(db, "enrolments", email);
  const actorUid = auth.currentUser.uid;
  const classLogin = await getClassLogin(className);
  const preflight = await dataApi.getDocFromServer(enrolmentRef);
  let beforeProfile = null;
  if (preflight.exists()) {
    let profile;
    try { profile = await getStudent(preflight.data().studentId); }
    catch (error) {
      if (error.code === "permission-denied") throw new Error("This student already exists outside your class. Only a super admin can move them into your class.");
      throw error;
    }
    if (!profile || profile.deleting) throw new Error("This student record needs administrator review before it can be added.");
    requireManagedStudent(profile);
    beforeProfile = profile;
    if (teacherApproval?.role !== "superadmin" && profile.className !== className) throw new Error("This student already belongs to another class. Only a super admin can move them.");
  }
  const loginUid = await updateLogin(email, classLogin.key, beforeProfile, true);
  if (auth.currentUser?.uid !== actorUid) throw new Error("The teacher account changed. Sign in again before adding students.");
  const newId = crypto.randomUUID();
  return dataApi.runTransaction(db, async transaction => {
    const enrolment = await transaction.get(enrolmentRef);
    const studentId = enrolment.exists() ? enrolment.data().studentId : newId;
    const profileRef = dataApi.doc(db, "students", studentId);
    let existing;
    try { existing = await transaction.get(profileRef); }
    catch (error) {
      if (enrolment.exists() && error.code === "permission-denied") throw new Error("This student already exists outside your class. Only a super admin can move them into your class.");
      throw error;
    }
    const currentClass = await requireClassInTransaction(transaction, className);
    if (currentClass.data().passwordUpdating || currentClass.data().loginKeyId !== classLogin.key.id) throw new Error("The class password changed during setup. Try adding the student again.");
    if (existing.exists()) {
      if (teacherApproval?.role !== "superadmin") requireManagedStudent(existing.data());
      // Only super admins may move an existing student; never duplicate progress.
      const before = existing.data();
      if (teacherApproval?.role !== "superadmin" && before.className !== className) throw new Error("This student already belongs to another class. Only a super admin can move them.");
      if (before.deleting) throw new Error("This student’s records are being deleted. Finish the deletion before adding them again.");
      if (before.ownerUid && before.ownerUid !== loginUid) throw new Error("This student is linked to a different login. Ask the project administrator to repair it.");
      const active = before.active !== false && enrolment.data().active !== false;
      const classNames = className ? [className] : [];
      const changed = before.loginKeyId !== classLogin.key.id || !before.passwordLoginReady || !before.ownerUid || before.active !== active || classNames.length !== before.classNames?.length || classNames.some((name, index) => name !== before.classNames[index]);
      const loginValidAfter = changed ? Math.ceil(Date.now() / 1000) : before.loginValidAfter || 0;
      if (changed) {
        transaction.update(profileRef, { active, classNames, className, ownerUid: loginUid, passwordLoginReady: true, loginKeyId: classLogin.key.id, loginValidAfter });
        transaction.set(enrolmentRef, { email, studentId, active });
      }
      return { id: studentId, ...before, active, classNames, className, ownerUid: loginUid, passwordLoginReady: true, loginKeyId: classLogin.key.id, loginValidAfter, cloud: true };
    } else {
      const profile = {
        nickname, className, classNames: className ? [className] : [], email, ownerUid: loginUid, passwordLoginReady: true, loginKeyId: classLogin.key.id, loginValidAfter: 0, active: true,
        createdAt: new Date().toISOString(), medals: [], summary: emptySummary(),
      };
      transaction.set(profileRef, profile);
      transaction.set(enrolmentRef, { email, studentId, active: true });
      return { id: studentId, ...profile, cloud: true };
    }
  }).then(waitForLoginReady);
}

export async function resolveEnrolledStudent(user) {
  const email = user.email?.trim().toLowerCase();
  if (!email || !signedInAs(user.uid)) throw new Error("Password sign-in has not been set up for this student. Use Google sign-in or ask your teacher for help.");
  const enrolmentRef = dataApi.doc(db, "enrolments", email);
  return dataApi.runTransaction(db, async transaction => {
    const enrolment = await transaction.get(enrolmentRef);
    if (!enrolment.exists()) throw new Error("Your teacher hasn’t added this email yet. Ask your teacher to add you, then sign in again.");
    if (!enrolment.data().active) throw new Error("Your student account is disabled. Ask your teacher for help.");
    const studentId = enrolment.data().studentId;
    const profileRef = dataApi.doc(db, "students", studentId);
    const profile = await transaction.get(profileRef);
    if (!profile.exists()) throw new Error("Your class account needs your teacher’s help before you can sign in.");
    if (!profile.data().className) throw new Error("Your account needs a class. Ask a super admin to assign you before signing in.");
    if (profile.data().active === false || profile.data().deleting) throw new Error("Your student account is disabled. Ask your teacher for help.");
    if (!profile.data().ownerUid && sessionProvider !== "google.com") throw new Error("Password sign-in setup is incomplete. Ask your teacher for help.");
    if (profile.data().ownerUid && profile.data().ownerUid !== user.uid) throw new Error("This student record is linked to a different account. Ask your teacher to check it.");
    if (!profile.data().ownerUid) transaction.update(profileRef, { ownerUid: user.uid });
    return { id: studentId, ...profile.data(), ownerUid: user.uid, cloud: true };
  });
}

export function emptySummary() {
  return { games: 0, totalCorrect: 0, totalResponseMs: 0, bestScore: 0, lastPlayed: null };
}

export async function updateStudent(id, changes) {
  await dataApi.updateDoc(dataApi.doc(db, "students", id), changes);
  return getStudent(id);
}

export async function listStudents(after = null) {
  requireApprovedTeacher();
  const admin = teacherApproval?.role === "superadmin";
  const classIds = classIdsFor(teacherApproval);
  if (!admin && !classIds.length) return { students: [], cursor: null, more: false };
  // Each query leaves room for the approval and class-ownership rule lookups.
  const groups = admin ? [null] : Array.from({ length: Math.ceil(classIds.length / 8) }, (_, index) => classIds.slice(index * 8, index * 8 + 8));
  const pages = await Promise.all(groups.map(ids => {
    const constraints = ids ? [dataApi.where("className", "in", ids), dataApi.orderBy(dataApi.documentId())] : [dataApi.orderBy("nickname")];
    if (after) constraints.push(dataApi.startAfter(after));
    constraints.push(dataApi.limit(100));
    return dataApi.getDocsFromServer(dataApi.query(dataApi.collection(db, "students"), ...constraints));
  }));
  const documents = pages.flatMap(page => page.docs);
  // A shared document-ID cursor keeps pagination stable across query groups.
  if (!admin) documents.sort((first, second) => first.id < second.id ? -1 : first.id > second.id ? 1 : 0);
  const visible = documents.slice(0, 100);
  return {
    students: visible.map(doc => ({ id: doc.id, ...doc.data(), cloud: true })),
    cursor: visible.at(-1) || null, more: documents.length >= 100,
  };
}

export async function listClasses() {
  requireApprovedTeacher();
  if (teacherApproval?.role !== "superadmin") {
    const snapshots = await Promise.all(classIdsFor(teacherApproval).map(id => dataApi.getDocFromServer(dataApi.doc(db, "classes", id))));
    return snapshots.filter(snapshot => snapshot.exists()).map(snapshot => ({ id: snapshot.id, ...snapshot.data() }))
      .sort((first, second) => first.name.localeCompare(second.name));
  }
  const snapshot = await dataApi.getDocsFromServer(dataApi.query(dataApi.collection(db, "classes"), dataApi.orderBy("name")));
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export async function createClass(name, password) {
  validateClassPassword(password);
  requireApprovedTeacher();
  const id = normaliseClassName(name);
  if (!id) throw new Error("Enter a class name.");
  const email = normaliseEmail(auth.currentUser.email);
  const accessId = crypto.randomUUID(), loginKeyId = crypto.randomUUID();
  const result = await dataApi.runTransaction(db, async transaction => {
    const approvalRef = dataApi.doc(db, "teachers", email);
    const approval = await transaction.get(approvalRef);
    if (!approval.exists() || !approval.data().enabled || approval.data().deleting) throw new Error("Your teacher access is unavailable.");
    const reference = dataApi.doc(db, "classes", id);
    let existing;
    try { existing = await transaction.get(reference); }
    catch (error) {
      if (error.code === "permission-denied") throw new Error("That class name is unavailable. Choose another name or ask a super admin.");
      throw error;
    }
    if (existing.exists()) throw new Error("That class name is already in use. Choose another name.");
    const record = { name: id, teacherEmail: email, accessId, loginKeyId, pendingLoginKeyId: null, passwordUpdating: false };
    transaction.set(reference, record);
    transaction.set(dataApi.doc(db, "classPasswords", loginKeyId), { classId: id, accessId, password, createdAt: new Date().toISOString() });
    transaction.update(approvalRef, { classId: null, classIds: [...classIdsFor(approval.data()), id] });
    return { id, ...record };
  });
  await isTeacher(auth.currentUser);
  return result;
}

function normaliseClassName(name) {
  const value = String(name || "").trim().toUpperCase();
  if (value.length > 24 || (value && !/^[A-Z0-9 _-]+$/.test(value))) throw new Error("Use a class name up to 24 letters, numbers, spaces, hyphens or underscores.");
  return value;
}

async function requireClassInTransaction(transaction, name) {
  requireOwnClass(name);
  const snapshot = await transaction.get(dataApi.doc(db, "classes", name));
  if (!snapshot.exists() || snapshot.data().deleting) throw new Error("This class is unavailable. Refresh the classes and choose another.");
  return snapshot;
}

export async function editStudent(id, nickname, className) {
  requireApprovedTeacher();
  nickname = nickname.trim();
  className = normaliseClassName(className);
  if (!nickname || nickname.length > 32) throw new Error("Enter a student name up to 32 characters.");
  const original = await getStudent(id);
  if (!original || original.deleting) throw new Error("This student is unavailable or being deleted.");
  requireManagedStudent(original);
  if (teacherApproval?.role !== "superadmin" && className !== original.className) throw new Error("Only a super admin can move students between classes.");
  const moving = className !== original.className;
  let destination = null, loginUid = original.ownerUid;
  if (moving && className) {
    destination = await getClassLogin(className);
    if (original.className) {
      const sourceClass = await dataApi.getDocFromServer(dataApi.doc(db, "classes", original.className));
      if (sourceClass.data()?.passwordUpdating) throw new Error("Finish the current class's password change before moving this student.");
    }
    loginUid = await updateLogin(original.email, destination.key, original, true);
  }
  return dataApi.runTransaction(db, async transaction => {
    const reference = dataApi.doc(db, "students", id);
    const profile = await transaction.get(reference);
    if (!profile.exists() || profile.data().deleting) throw new Error("This student is unavailable or being deleted.");
    const before = profile.data();
    requireManagedStudent(before);
    if (teacherApproval?.role !== "superadmin" && className !== before.className) throw new Error("Only a super admin can move students between classes.");
    requireOwnClass(className);
    if (className && className !== before.className) await requireClassInTransaction(transaction, className);
    if (before.className !== original.className || before.loginKeyId !== original.loginKeyId) throw new Error("This student's class changed. Refresh before trying again.");
    if (destination) {
      const target = await requireClassInTransaction(transaction, className);
      if (target.data().passwordUpdating || target.data().loginKeyId !== destination.key.id) throw new Error("The class password changed. Retry the student move.");
    }
    const changes = { nickname, className, classNames: className === before.className ? before.classNames : className ? [className] : [],
      ...(destination ? { ownerUid: loginUid, passwordLoginReady: true, loginKeyId: destination.key.id, loginValidAfter: Math.ceil(Date.now() / 1000) } : {}) };
    if (nickname !== before.nickname || className !== before.className) transaction.update(reference, changes);
    return { id, ...before, ...changes, cloud: true };
  }).then(waitForLoginReady);
}

export async function setClassPassword(id, password, onProgress = () => {}) {
  requireOwnClass(id);
  validateClassPassword(password);
  const current = await getClassLogin(id);
  if (current.key.password === password) return;
  const keyId = crypto.randomUUID();
  await dataApi.runTransaction(db, async transaction => {
    const snapshot = await requireClassInTransaction(transaction, id);
    if (snapshot.data().passwordUpdating || snapshot.data().loginKeyId !== current.loginKeyId) throw new Error("This class changed. Refresh and retry.");
    transaction.set(dataApi.doc(db, "classPasswords", keyId), { classId: id, accessId: current.accessId, password, createdAt: new Date().toISOString() });
    transaction.update(snapshot.ref, { pendingLoginKeyId: keyId, passwordUpdating: true });
  });
  await finishClassPasswordChange(id, onProgress);
}

export async function finishClassPasswordChange(id, onProgress = () => {}) {
  requireOwnClass(id);
  const reference = dataApi.doc(db, "classes", id);
  const snapshot = await dataApi.getDocFromServer(reference);
  if (!snapshot.exists() || snapshot.data().deleting) throw new Error("This class is unavailable.");
  if (!snapshot.data().passwordUpdating || !snapshot.data().pendingLoginKeyId) return;
  const key = await getLoginKey(snapshot.data().pendingLoginKeyId);
  let cursor = null, updated = 0, validAfter = 0;
  while (true) {
    const constraints = [dataApi.where("className", "==", id), dataApi.orderBy(dataApi.documentId()), dataApi.limit(100)];
    if (cursor) constraints.push(dataApi.startAfter(cursor));
    const page = await dataApi.getDocsFromServer(dataApi.query(dataApi.collection(db, "students"), ...constraints));
    for (const document of page.docs) {
      const profile = document.data();
      validAfter = Math.max(validAfter, profile.loginValidAfter || 0);
      if (profile.deleting || profile.loginKeyId === key.id) continue;
      const uid = await updateLogin(profile.email, key, profile, true);
      const changedAt = await dataApi.runTransaction(db, async transaction => {
        const current = await transaction.get(document.ref);
        const currentClass = await transaction.get(reference);
        if (!current.exists() || current.data().className !== id || current.data().deleting
          || currentClass.data()?.pendingLoginKeyId !== key.id) throw new Error("A student or class changed during the password update. Refresh and finish the change.");
        if (current.data().ownerUid && current.data().ownerUid !== uid) throw new Error("This student login needs administrator review.");
        if (current.data().loginKeyId === key.id) return current.data().loginValidAfter || 0;
        const next = Math.ceil(Date.now() / 1000);
        transaction.update(document.ref, { ownerUid: uid, passwordLoginReady: true, loginKeyId: key.id, loginValidAfter: next });
        return next;
      });
      validAfter = Math.max(validAfter, changedAt);
      updated++;
      onProgress(`${updated} student login${updated === 1 ? "" : "s"} updated...`);
    }
    cursor = page.docs.at(-1);
    if (page.size < 100) break;
  }
  await waitForLoginReady({ loginValidAfter: validAfter });
  await dataApi.runTransaction(db, async transaction => {
    const current = await transaction.get(reference);
    if (current.exists() && !current.data().passwordUpdating && current.data().loginKeyId === key.id) return;
    if (!current.exists() || current.data().pendingLoginKeyId !== key.id) throw new Error("This class changed. Refresh before continuing.");
    transaction.update(reference, { loginKeyId: key.id, pendingLoginKeyId: null, passwordUpdating: false });
  });
}

export async function assignClassTeacher(id, address) {
  requireSuperAdmin();
  const teacherEmail = address ? normaliseEmail(address) : null;
  return dataApi.runTransaction(db, async transaction => {
    const snapshot = await requireClassInTransaction(transaction, id);
    if ((snapshot.data().teacherEmail || null) === teacherEmail) return;
    const oldEmail = snapshot.data().teacherEmail;
    const oldRef = oldEmail ? dataApi.doc(db, "teachers", oldEmail) : null;
    const old = oldRef ? await transaction.get(oldRef) : null;
    const newRef = teacherEmail ? dataApi.doc(db, "teachers", teacherEmail) : null;
    const target = newRef ? await transaction.get(newRef) : null;
    if (teacherEmail && (!target.exists() || !target.data().enabled || target.data().deleting)) throw new Error("Choose an enabled teacher.");
    if (old?.exists()) transaction.update(oldRef, { classId: null, classIds: classIdsFor(old.data()).filter(classId => classId !== id) });
    if (newRef) transaction.update(newRef, { classId: null, classIds: [...new Set([...classIdsFor(target.data()), id])] });
    transaction.update(snapshot.ref, { teacherEmail });
  });
}

export async function deleteTeacher(address, onProgress = () => {}) {
  requireSuperAdmin();
  const email = normaliseEmail(address);
  if (email === auth.currentUser.email?.toLowerCase()) throw new Error("You can’t delete your own teacher account.");
  const reference = dataApi.doc(db, "teachers", email);
  const exists = await dataApi.runTransaction(db, async transaction => {
    const actor = await transaction.get(dataApi.doc(db, "teachers", normaliseEmail(auth.currentUser.email)));
    const target = await transaction.get(reference);
    if (!actor.exists() || !actor.data().enabled || actor.data().role !== "superadmin") throw new Error("Your teacher access is no longer enabled.");
    if (!target.exists()) return false;
    transaction.update(reference, { enabled: false, deleting: true, updatedAt: new Date().toISOString(), updatedByUid: auth.currentUser.uid });
    return true;
  });
  if (!exists) return;
  onProgress("Removing class assignments…");
  while (true) {
    const classes = await dataApi.getDocsFromServer(dataApi.query(dataApi.collection(db, "classes"), dataApi.where("teacherEmail", "==", email), dataApi.limit(100)));
    if (classes.empty) break;
    for (const item of classes.docs) await dataApi.runTransaction(db, async transaction => {
      const current = await transaction.get(item.ref);
      if (current.exists() && current.data().teacherEmail === email) transaction.update(item.ref, { teacherEmail: null });
    });
  }
  onProgress("Deleting teacher access…");
  await dataApi.runTransaction(db, async transaction => {
    const current = await transaction.get(reference);
    if (!current.exists()) return;
    if (!current.data().deleting || current.data().enabled) throw new Error("Teacher deletion could not be confirmed. Refresh and retry.");
    transaction.delete(dataApi.doc(db, "teacherRewards", email));
    transaction.delete(reference);
  });
}

export async function deleteClass(id, onProgress = () => {}) {
  requireSuperAdmin();
  const reference = dataApi.doc(db, "classes", id);
  const exists = await dataApi.runTransaction(db, async transaction => {
    const current = await transaction.get(reference);
    if (!current.exists()) return false;
    const assignedRef = current.data().teacherEmail ? dataApi.doc(db, "teachers", current.data().teacherEmail) : null;
    const assigned = assignedRef ? await transaction.get(assignedRef) : null;
    if (assigned?.exists()) transaction.update(assignedRef, { classId: null, classIds: classIdsFor(assigned.data()).filter(classId => classId !== id) });
    transaction.update(reference, { deleting: true, teacherEmail: null });
    return true;
  });
  if (!exists) return;
  let removed = 0;
  while (true) {
    const students = await dataApi.getDocsFromServer(dataApi.query(dataApi.collection(db, "students"), dataApi.where("classNames", "array-contains", id), dataApi.limit(100)));
    if (students.empty) break;
    for (const item of students.docs) {
      await dataApi.runTransaction(db, async transaction => {
        const current = await transaction.get(item.ref);
        if (!current.exists() || !current.data().classNames.includes(id)) return;
        // Class deletion explicitly moves its students to Unassigned, retaining all records.
        transaction.update(item.ref, { className: "", classNames: [] });
      });
      removed++;
      onProgress(`${removed} student${removed === 1 ? "" : "s"} set to Unassigned…`);
    }
  }
  onProgress("Deleting class…");
  await dataApi.runTransaction(db, async transaction => {
    const current = await transaction.get(reference);
    if (!current.exists()) return;
    if (!current.data().deleting) throw new Error("Class deletion could not be confirmed. Refresh and retry.");
    transaction.delete(reference);
  });
}

export async function getGames(studentId, { from, until, after = null } = {}) {
  const constraints = [];
  if (from) constraints.push(dataApi.where("startedAt", ">=", from));
  if (until) constraints.push(dataApi.where("startedAt", "<", until));
  constraints.push(dataApi.orderBy("startedAt", "desc"));
  if (after) {
    const cursor = gameCursors.get(after);
    if (!cursor) throw new Error("Refresh the results before loading older games.");
    constraints.push(dataApi.startAfter(cursor));
  }
  constraints.push(dataApi.limit(GAME_PAGE_SIZE));
  const snapshot = await dataApi.getDocsFromServer(dataApi.query(dataApi.collection(db, "students", studentId, "games"), ...constraints));
  return snapshot.docs.map(doc => {
    const game = { ...doc.data(), id: doc.id, synced: true };
    gameCursors.set(game, doc);
    return game;
  });
}

export async function saveFirstRound(game) {
  if (!game.firstRound) throw new Error("Answer all 12 flashcards before saving the first round.");
  const reference = dataApi.doc(db, "students", game.studentId, "games", game.id);
  const { synced, cloud, ...record } = structuredClone(game);
  record.phase = "first-round-complete";
  record.index = 0;
  record.completedAt = null;
  record.quiz = null;
  // Legacy fields required by the deployed schema; unused by the game and reports.
  record.score = record.firstRound.gotIt * 5;
  await dataApi.runTransaction(db, async transaction => {
    const existing = await transaction.get(reference);
    if (existing.exists()) return;
    transaction.set(reference, record);
  });
}

export async function saveGame(game) {
  const profileRef = dataApi.doc(db, "students", game.studentId);
  const gameRef = dataApi.doc(db, "students", game.studentId, "games", game.id);
  const { synced, cloud, ...record } = game;
  record.score = 0; // Compatibility with the deployed schema; scoring has been removed.
  const updated = await dataApi.runTransaction(db, async transaction => {
    // Replaying a pending save after a connection failure never counts twice.
    const existing = await transaction.get(gameRef);
    const profile = await transaction.get(profileRef);
    if (!profile.exists()) throw new Error("The student account could not be found.");
    if (existing.exists() && existing.data().phase === "complete") return { id: game.studentId, ...profile.data(), cloud: true };
    // The first-round snapshot stays fixed when the same game record is completed.
    if (existing.exists()) record.firstRound = existing.data().firstRound;
    const stats = gameStats(record);
    const before = profile.data();
    const summary = { ...emptySummary(), ...before.summary };
    transaction.set(gameRef, record);
    const changes = {
      summary: {
        games: summary.games + 1,
        totalCorrect: summary.totalCorrect + stats.correct,
        totalResponseMs: summary.totalResponseMs + game.cards.reduce((sum, card) => sum + card.responseMs, 0),
        bestScore: summary.bestScore, // Retain the legacy field without calculating scores.
        lastPlayed: !summary.lastPlayed || game.completedAt > summary.lastPlayed ? game.completedAt : summary.lastPlayed,
      },
      medals: [...new Set([...(before.medals || []), ...(stats.medal ? [game.table] : [])])].sort((a, b) => a - b),
    };
    transaction.update(profileRef, changes);
    return { id: game.studentId, ...before, ...changes, cloud: true };
  });
  return updated;
}
