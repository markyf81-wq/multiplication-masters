const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));

export function chooseStudentMove({ email, studentId, className, classes, data, onBusy }) {
  return new Promise(resolve => {
    const dialog = document.createElement("dialog");
    dialog.className = "class-admin-dialog";
    dialog.setAttribute("aria-labelledby", "student-claim-title");
    dialog.innerHTML = `<h2 id="student-claim-title">Student already enrolled</h2><p>${esc(email)}</p><p>Move this student into one of your classes? Their existing name, results and medals are kept. They will use the destination class password. Disabled accounts stay disabled.</p><form class="stack-form"><label>Destination class<select name="className" required>${classes.map(item => `<option value="${esc(item.name)}" ${item.name === className ? "selected" : ""}>${esc(item.name)}</option>`).join("")}</select></label><p class="notice" role="alert" tabindex="-1" hidden></p><div class="dialog-actions"><button class="button secondary" type="button" data-skip-move>Skip student</button><button class="button" type="submit" ${classes.length ? "" : "disabled"}>Move student</button></div></form>`;
    document.body.append(dialog);
    let busy = false, result = null;
    dialog.addEventListener("cancel", event => { if (busy) event.preventDefault(); });
    dialog.querySelector("[data-skip-move]").addEventListener("click", () => { if (!busy) dialog.close(); });
    dialog.addEventListener("close", () => { dialog.remove(); resolve(result); }, { once: true });
    dialog.querySelector("form").addEventListener("submit", async event => {
      event.preventDefault(); event.stopPropagation();
      if (busy || !event.target.reportValidity()) return;
      const target = event.target.elements.className.value;
      const status = dialog.querySelector('[role="alert"]');
      busy = true; onBusy(true);
      dialog.querySelectorAll("button, select").forEach(control => { control.disabled = true; });
      status.hidden = false; status.textContent = "Moving student...";
      try {
        result = await data.claimStudent(email, target, studentId);
        dialog.close();
      } catch (error) { status.textContent = error.message || "Move not confirmed. Retry to finish."; status.focus(); }
      finally {
        busy = false; onBusy(false);
        if (dialog.isConnected) dialog.querySelectorAll("button, select").forEach(control => { control.disabled = false; });
      }
    });
    dialog.showModal();
  });
}
