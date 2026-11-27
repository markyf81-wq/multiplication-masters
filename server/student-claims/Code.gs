// Deploy as the project owner's Apps Script web app. It accepts only an opaque
// request ID; Firebase rules authenticate and authorise the stored request.
function doPost(event) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return ContentService.createTextOutput('busy');
  try {
    const body = String(event && event.postData && event.postData.contents || '');
    const id = body.length <= 200 ? JSON.parse(body).requestId : '';
    if (/^[a-f0-9-]{36}$/.test(id)) processStudentClaim_(id);
  } catch (_) {
    // Never log request bodies, student records, passwords or OAuth tokens.
  } finally { lock.releaseLock(); }
  return ContentService.createTextOutput('accepted');
}

function claimConfiguration_() {
  const project = PropertiesService.getScriptProperties().getProperty('FIREBASE_PROJECT_ID');
  if (!project || !/^[a-z0-9-]+$/.test(project)) throw new Error('Project configuration is missing.');
  return { project: project, root: 'projects/' + project + '/databases/(default)/documents' };
}

function claimRequest_(url, method, body, missingOkay) {
  const response = UrlFetchApp.fetch(url, {
    method: method || 'get', contentType: 'application/json',
    // Charge API quota to the configured Firebase project, where Auth is enabled,
    // rather than the separate default Apps Script project.
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': claimConfiguration_().project },
    muteHttpExceptions: true, ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  });
  const status = response.getResponseCode();
  if (missingOkay && status === 404) return null;
  if (status < 200 || status >= 300) {
    let details = {};
    try { details = JSON.parse(response.getContentText()).error || {}; } catch (_) {}
    const reason = (details.details || []).find(item => item.reason)?.reason || '';
    // Log service/error codes only, never request paths, payloads or Google error
    // messages: those can contain account identifiers or private configuration.
    console.error(JSON.stringify({ event: 'student_claim_api_error', service: url.split('/')[2], httpStatus: status, status: details.status || '', reason: reason }));
    const error = new Error('The account service could not complete this move. Retry to finish.');
    if (status === 403) error.publicMessage = 'The student move service needs administrator attention. Your student records have been kept.';
    throw error;
  }
  return response.getContentText() ? JSON.parse(response.getContentText()) : {};
}

function claimValue_(value) {
  if (value === null) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return { integerValue: String(value) };
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(claimValue_) } };
  const fields = {};
  Object.keys(value).forEach(key => { fields[key] = claimValue_(value[key]); });
  return { mapValue: { fields: fields } };
}

function claimDecode_(value) {
  if ('nullValue' in value) return null;
  if ('stringValue' in value) return value.stringValue;
  if ('timestampValue' in value) return value.timestampValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('booleanValue' in value) return value.booleanValue;
  if ('arrayValue' in value) return (value.arrayValue.values || []).map(claimDecode_);
  if ('mapValue' in value) return claimFields_(value.mapValue.fields || {});
  throw new Error('Unsupported account record.');
}

function claimFields_(fields) {
  const result = {};
  Object.keys(fields).forEach(key => { result[key] = claimDecode_(fields[key]); });
  return result;
}

function claimGet_(config, path, transaction) {
  let record;
  if (transaction) {
    const response = claimRequest_('https://firestore.googleapis.com/v1/' + config.root + ':batchGet', 'post', { documents: [config.root + '/' + path], transaction: transaction });
    const entry = Array.isArray(response) ? response[0] : response;
    record = entry && entry.found || null;
  } else {
    const url = 'https://firestore.googleapis.com/v1/' + config.root + '/' + path.split('/').map(encodeURIComponent).join('/');
    record = claimRequest_(url, 'get', undefined, true);
  }
  return record ? { path: path, name: record.name, data: claimFields_(record.fields || {}) } : null;
}

function claimWrite_(config, path, changes) {
  return { update: { name: config.root + '/' + path, fields: claimValue_(changes).mapValue.fields }, updateMask: { fieldPaths: Object.keys(changes) } };
}

function claimTransaction_(config, action) {
  const base = 'https://firestore.googleapis.com/v1/projects/' + config.project + '/databases/(default)/documents';
  const transaction = claimRequest_(base + ':beginTransaction', 'post', {}).transaction;
  try {
    const result = action(transaction);
    claimRequest_(base + ':commit', 'post', { transaction: transaction, writes: result.writes || [] });
    return result.value;
  } catch (error) {
    try { claimRequest_(base + ':rollback', 'post', { transaction: transaction }); } catch (_) {}
    throw error;
  }
}

function claimCheck_(condition, message) {
  if (!condition) { const error = new Error(message); error.publicMessage = message; throw error; }
}

function claimState_(config, id, transaction) {
  const request = claimGet_(config, 'studentClaims/' + id, transaction);
  claimCheck_(request, 'Move request not found.');
  const data = request.data;
  claimCheck_(['pending', 'processing', 'retry', 'done'].indexOf(data.status) !== -1, 'This move request has ended. Start again from Add student.');
  if (data.status === 'done') return { request: request, done: true };
  claimCheck_(typeof data.studentId === 'string' && /^[a-zA-Z0-9_-]+$/.test(data.studentId)
    && typeof data.targetClassId === 'string' && /^[A-Z0-9 _-]{1,24}$/.test(data.targetClassId)
    && typeof data.createdByUid === 'string' && data.createdByUid === config.actor.uid, 'Invalid move request.');
  const approval = claimGet_(config, 'teachers/' + config.actor.email, transaction);
  claimCheck_(approval && approval.data.enabled === true && !approval.data.deleting, 'Your teacher access is no longer enabled.');
  const target = claimGet_(config, 'classes/' + data.targetClassId, transaction);
  const classes = Array.isArray(approval.data.classIds) ? approval.data.classIds : approval.data.classId ? [approval.data.classId] : [];
  claimCheck_(target && !target.data.deleting, 'The destination class is unavailable.');
  claimCheck_(approval.data.role === 'superadmin' || (classes.indexOf(data.targetClassId) !== -1 && target.data.teacherEmail === config.actor.email), 'You can only move students into your assigned classes.');
  claimCheck_(!target.data.passwordUpdating, 'Finish the destination class password change, then retry this move.');
  const profile = claimGet_(config, 'students/' + data.studentId, transaction);
  claimCheck_(profile && typeof profile.data.email === 'string', 'Student record not found.');
  const enrolment = claimGet_(config, 'enrolments/' + profile.data.email, transaction);
  const teacherStudent = claimGet_(config, 'teachers/' + profile.data.email, transaction);
  claimCheck_(!teacherStudent, 'Teacher accounts cannot be claimed as students.');
  claimCheck_(profile && !profile.data.deleting
    && enrolment && enrolment.data.studentId === data.studentId, 'This student record changed or is being deleted. Refresh and try again.');
  claimCheck_(typeof profile.data.ownerUid === 'string' && !!profile.data.ownerUid, 'This student login needs administrator repair before it can be moved.');
  const key = claimGet_(config, 'classPasswords/' + target.data.loginKeyId, transaction);
  claimCheck_(key && key.data.classId === data.targetClassId && key.data.accessId === target.data.accessId
    && typeof key.data.password === 'string' && key.data.password.length >= 6, 'The destination class password needs administrator review.');
  return { request: request, profile: profile, enrolment: enrolment, target: target, key: key };
}

function processStudentClaim_(id) {
  const config = claimConfiguration_();
  let locked = false;
  try {
    const queued = claimGet_(config, 'studentClaims/' + id);
    if (!queued || queued.data.status === 'done' || queued.data.status === 'failed') return;
    const creators = claimRequest_('https://identitytoolkit.googleapis.com/v1/projects/' + config.project + '/accounts:lookup', 'post', { localId: [queued.data.createdByUid] }).users || [];
    const creator = creators.find(account => account.localId === queued.data.createdByUid);
    claimCheck_(creator && !creator.disabled && creator.emailVerified === true && typeof creator.email === 'string'
      && (creator.providerUserInfo || []).some(provider => provider.providerId === 'google.com'), 'Your teacher Google account is no longer available.');
    config.actor = { uid: creator.localId, email: creator.email.toLowerCase() };
    claimCheck_(queued.data.status !== 'pending' || Date.now() - Date.parse(queued.data.createdAt) <= 86400000, 'This move request expired. Add the student again.');
    const started = claimTransaction_(config, transaction => {
      const state = claimState_(config, id, transaction);
      if (state.done) return { value: false };
      const pending = state.profile.data.claimPending;
      const previous = pending && pending !== id ? claimGet_(config, 'studentClaims/' + pending, transaction) : null;
      const writes = [
        claimWrite_(config, state.profile.path, { claimPending: id }),
        claimWrite_(config, state.enrolment.path, { claimRequestId: id }),
        claimWrite_(config, state.request.path, { status: 'processing', message: 'Moving student...', attemptedAt: new Date().toISOString() }),
      ];
      if (previous && previous.data.status !== 'done') writes.push(claimWrite_(config, previous.path, { status: 'failed', message: 'A newer move replaced this request. Refresh the student record.' }));
      return { writes: writes, value: true };
    });
    if (!started) return;
    locked = true;
    const state = claimTransaction_(config, transaction => ({ value: claimState_(config, id, transaction) }));
    const uid = state.profile.data.ownerUid;
    const account = claimRequest_('https://identitytoolkit.googleapis.com/v1/projects/' + config.project + '/accounts:lookup', 'post', { localId: [uid] });
    claimCheck_(account.users && account.users.length === 1 && account.users[0].localId === uid
      && String(account.users[0].email || '').toLowerCase() === state.profile.data.email, 'This student is linked to a different login. Ask a super admin for help.');
    claimRequest_('https://identitytoolkit.googleapis.com/v1/projects/' + config.project + '/accounts:update', 'post', { localId: uid, password: state.key.data.password });
    claimTransaction_(config, transaction => {
      const current = claimState_(config, id, transaction);
      claimCheck_(!current.done && current.profile.data.claimPending === id && current.profile.data.ownerUid === uid
        && current.target.data.loginKeyId === state.target.data.loginKeyId, 'The student or class changed during this move. Retry to finish.');
      const active = current.profile.data.active !== false && current.enrolment.data.active !== false;
      return { writes: [
        claimWrite_(config, current.profile.path, { className: current.request.data.targetClassId, classNames: [current.request.data.targetClassId],
          active: active, loginKeyId: current.target.data.loginKeyId, passwordLoginReady: true, loginValidAfter: Math.ceil(Date.now() / 1000), claimPending: null }),
        claimWrite_(config, current.enrolment.path, { active: active, claimRequestId: id }),
        claimWrite_(config, current.request.path, { status: 'done', message: 'Student moved.', completedAt: new Date().toISOString() }),
      ] };
    });
  } catch (error) {
    try {
      const request = claimGet_(config, 'studentClaims/' + id);
      if (request && request.data.status !== 'done' && request.data.status !== 'failed') {
        const profile = claimGet_(config, 'students/' + request.data.studentId);
        const ownsLock = profile && profile.data.claimPending === id;
        const message = error.publicMessage || 'Move not confirmed. Retry to finish.';
        claimRequest_('https://firestore.googleapis.com/v1/projects/' + config.project + '/databases/(default)/documents:commit', 'post', {
          writes: [claimWrite_(config, request.path, { status: locked || ownsLock ? 'retry' : 'failed', message: message })],
        });
      }
    } catch (_) {}
  }
}
