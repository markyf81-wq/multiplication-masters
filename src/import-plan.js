// Keep duplicate detection bounded. This reads enrolment references only, not
// other classes' profiles, results or passwords.
export async function prepareImportPlan(students, className, lookup, onProgress = () => {}) {
  const plan = new Array(students.length);
  let next = 0, finished = 0, failure = null;
  await Promise.all(Array.from({ length: Math.min(4, students.length) }, async () => {
    while (!failure && next < students.length) {
      const index = next++, student = students[index];
      try {
        const existing = await lookup(student.email);
        if (failure) return;
        plan[index] = { ...student, className, existing, action: existing ? "skip" : "add" };
        onProgress(++finished, students.length);
      } catch (error) { failure ||= error; }
    }
  }));
  if (failure) throw failure;
  return plan;
}

export function importOperations(plan) {
  return plan.filter(item => item.action === "add" || item.action === "move").map(item => ({
    nickname: item.nickname, email: item.email, className: item.className, action: item.action,
    ...(item.existing ? { studentId: item.existing.studentId } : {}),
  }));
}
