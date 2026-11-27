// A separate in-memory Auth session keeps teacher sign-in intact while provisioning students.
export function createStudentLoginManager({ authApi, appApi, config, actorUid }) {
  let secondaryAuth;
  let queue = Promise.resolve();
  return function provision({ email, password, candidates = [], ownerUid = null, create = false, recover }) {
    const actor = actorUid();
    const pending = queue.then(async () => {
      if (!actor || actorUid() !== actor) throw new Error("The teacher account changed. Sign in again before updating student logins.");
      if (!secondaryAuth) {
        secondaryAuth = authApi.getAuth(appApi.initializeApp(config, "student-enrolment"));
        await authApi.setPersistence(secondaryAuth, authApi.inMemoryPersistence);
      }
      const invalid = error => ["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password"].includes(error.code);
      const tried = new Set();
      async function attempt(values) {
        for (const value of values) {
          if (!value || tried.has(value)) continue;
          tried.add(value);
          try { return { result: await authApi.signInWithEmailAndPassword(secondaryAuth, email, value), used: value }; }
          catch (error) { if (!invalid(error)) throw error; }
        }
        return null;
      }
      try {
        let account = await attempt([password, ...candidates]);
        if (!account && create) {
          try { account = { result: await authApi.createUserWithEmailAndPassword(secondaryAuth, email, password), used: password }; }
          catch (error) { if (error.code !== "auth/email-already-in-use") throw error; }
        }
        if (!account && recover) account = await attempt(await recover());
        if (!account) throw new Error("This existing login could not be updated. Ask the project administrator to repair its password access. The student has not been moved.");
        const user = account.result.user;
        if (ownerUid && user.uid !== ownerUid) throw new Error("This student is linked to a different login. Ask the project administrator for help.");
        if (actorUid() !== actor) throw new Error("The teacher account changed. Sign in again before continuing.");
        if (account.used !== password) await authApi.updatePassword(user, password);
        return user.uid;
      } finally { await authApi.signOut(secondaryAuth); }
    });
    queue = pending.catch(() => {});
    return pending;
  };
}
