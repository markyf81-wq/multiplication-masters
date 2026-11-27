// The public helper receives an opaque request ID only. Firebase authorises the
// immutable request and delivers its confirmed result through this private doc.
export function createStudentClaimManager({ api, db, actor, endpoint, readStudent }) {
  async function claim(email, classId, studentId) {
    const teacher = actor();
    if (!teacher?.uid) throw new Error("Sign in with an approved teacher Google account.");
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint)) throw new Error("Student moves are not configured yet. Ask the project administrator to finish setup.");
    const enrolment = await api.getDocFromServer(api.doc(db, "enrolments", email));
    if (!enrolment.exists() || enrolment.data().studentId !== studentId) throw new Error("This enrolment changed. Check the email and try again.");
    let requestId = null, previousAttempt = null;
    const previousId = enrolment.data().claimRequestId;
    if (previousId) {
      try {
        const previous = await api.getDocFromServer(api.doc(db, "studentClaims", previousId));
        if (previous.exists() && previous.data().createdByUid === teacher.uid && previous.data().targetClassId === classId
          && ["pending", "processing", "retry"].includes(previous.data().status)) { requestId = previousId; previousAttempt = previous.data().attemptedAt || null; }
      } catch (error) { if (error.code !== "permission-denied") throw error; }
    }
    const resuming = !!requestId;
    requestId ||= crypto.randomUUID();
    const reference = api.doc(db, "studentClaims", requestId);
    if (!previousId || requestId !== previousId) await api.setDoc(reference, {
      studentId, targetClassId: classId, createdByUid: teacher.uid,
      status: "pending", createdAt: api.serverTimestamp(),
    });
    if (actor()?.uid !== teacher.uid) throw new Error("The teacher account changed. Sign in again.");
    await new Promise((resolve, reject) => {
      let stop, finished = false;
      const timer = setTimeout(() => finish(new Error("Move not confirmed yet. Keep this dialog open and retry to finish.")), 45000);
      function finish(error) {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        stop?.();
        error ? reject(error) : resolve();
      }
      stop = api.onSnapshot(reference, snapshot => {
        if (actor()?.uid !== teacher.uid) { finish(new Error("The teacher account changed. Sign in again.")); return; }
        if (!snapshot.exists() || snapshot.metadata.hasPendingWrites) return;
        const record = snapshot.data();
        if (record.status === "done") finish();
        else if (record.status === "failed" || (record.status === "retry" && (!resuming || (record.attemptedAt || null) !== previousAttempt))) finish(new Error(record.message || "Move not confirmed. Retry to finish."));
      }, error => finish(error));
      // An existing retry status must not reject before the helper can resume it.
      const trigger = fetch(endpoint, { method: "POST", mode: "no-cors", credentials: "omit", headers: { "Content-Type": "text/plain;charset=UTF-8" }, body: JSON.stringify({ requestId }) });
      trigger.catch(() => {});
      if (finished) stop?.();
    });
    if (actor()?.uid !== teacher.uid) throw new Error("The teacher account changed. Sign in again.");
    return readStudent(studentId);
  }
  return { claim };
}
