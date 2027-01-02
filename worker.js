/* =========================================================
   GAEL TECH API — VERSION 23.10.0
   PART 1/9 — CONFIGURATION & CORE FUNCTIONS
========================================================= */

const CONFIG = Object.freeze({

  SERVICE: "GAEL TECH API",
  VERSION: "23.17.0",

  ADMIN_EMAIL: "gaelmpango080@gmail.com",

  FIREBASE_PROJECT_ID: "gael-tech",

  FIREBASE_WEB_API_KEY:
    "AIzaSyCgNAYXZJ0tlQtpvEQpvoY6t-UytmFP-mI",

  FIREBASE_AUTH_DOMAIN:
    "gael-tech.firebaseapp.com",

  FIREBASE_DATABASE_URL:
    "https://gael-tech-default-rtdb.europe-west1.firebasedatabase.app",

  ALLOWED_ORIGIN:
    "https://gaelpro1.github.io",

  REGISTRATION_FEE: 5000,

  MINIMUM_WITHDRAWAL: 10000,
  MIN_WITHDRAWAL: 10000,

  TASK_REWARD_POINTS: 50,

  DAILY_TASK_LIMIT: 3,

  REFERRAL_COMMISSIONS: Object.freeze({
    1: 1500,
    2: 750,
    3: 300
  }),

  CURRENCY: "FC",

  POINTS_CURRENCY: "POINTS",

  COLLECTIONS: Object.freeze({

    USERS: "users",
    REFERRAL_CODES: "referralCodes",
    REFERRALS: "referrals",
    REFERRAL_COMMISSIONS: "referralCommissions",
    REGISTRATION_PAYMENTS: "registrationPayments",
    DEPOSITS: "deposits", // Legacy collection retained for historical records only; API routes are disabled.
    WITHDRAWALS: "withdrawals",
    TRANSACTIONS: "transactions",
    TASKS: "tasks",
    TASK_SUBMISSIONS: "taskSubmissions",
    NOTIFICATIONS: "notifications",
    ADMIN_LOGS: "adminLogs",
    SUPPORT_TICKETS: "supportTickets"

  }),

  PAYMENT_METHODS: Object.freeze([
    "Airtel Money",
    "M-Pesa",
    "Orange Money",
    "Afrimoney"
  ]),

  ACCOUNT_STATUSES: Object.freeze([
    "pending",
    "active",
    "suspended",
    "blocked"
  ])

});


/* =========================================================
   CUSTOM API ERROR
========================================================= */

class APIError extends Error {

  constructor(statusOrMessage, messageOrStatus, details = null) {

    const legacyMessageFirst = typeof statusOrMessage === "string";
    const status = legacyMessageFirst
      ? Number(messageOrStatus)
      : Number(statusOrMessage);

    const message = legacyMessageFirst
      ? statusOrMessage
      : messageOrStatus;

    super(String(message || "Request failed."));

    this.name = "APIError";

    this.status =
      Number.isInteger(status) && status >= 400 && status <= 599
        ? status
        : 500;

    this.details = details;

  }

}


/* =========================================================
   GENERAL HELPERS
========================================================= */

function nowISO() {
  return new Date().toISOString();
}


function generateId() {
  return crypto.randomUUID();
}


function normalizeEmail(email) {

  return String(email || "")
    .trim()
    .toLowerCase();

}


function normalizePhone(phone) {

  return String(phone || "")
    .replace(/[^\d+]/g, "")
    .trim();

}


function safeString(value, maxLength = 500) {

  return String(value ?? "")
    .trim()
    .slice(0, maxLength);

}


function validAmount(value) {

  const amount = Number(value);

  if (
    !Number.isFinite(amount) ||
    amount <= 0
  ) {

    throw new APIError(
      400,
      "Invalid amount."
    );

  }

  return amount;

}


function requireString(
  value,
  fieldName,
  maxLength = 500
) {

  const result = safeString(value, maxLength);

  if (!result) {

    throw new APIError(
      400,
      `${fieldName} is required.`
    );

  }

  return result;

}


function assertMethod(request, expectedMethod) {

  if (
    request.method.toUpperCase() !==
    expectedMethod.toUpperCase()
  ) {

    throw new APIError(
      405,
      "Method not allowed."
    );

  }

}


/* =========================================================
   JSON RESPONSE HELPERS
========================================================= */

function jsonResponse(
  data,
  status = 200,
  additionalHeaders = {}
) {

  return new Response(
    JSON.stringify(data),
    {
      status,

      headers: {
        "Content-Type":
          "application/json; charset=utf-8",

        "Cache-Control":
          "no-store, no-cache, must-revalidate",

        ...additionalHeaders
      }
    }
  );

}

/* =========================================================
   API RESPONSE, REQUEST, CORS AND FIREBASE AUTH HELPERS
   These helpers are used by the member and admin route handlers.
========================================================= */

function successResponse(data = {}, status = 200) {
  return jsonResponse({ ...data, success: true }, status);
}

async function readJSON(request) {
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new APIError(415, "Content-Type must be application/json.");
  }

  const raw = await request.text();
  if (!raw || !raw.trim()) return {};
  if (raw.length > 1_000_000) {
    throw new APIError(413, "Request body is too large.");
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("JSON body must be an object.");
    }
    return parsed;
  } catch {
    throw new APIError(400, "Request body contains invalid JSON.");
  }
}

function getCORSHeaders(request) {
  const origin = request.headers.get("Origin");
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Requested-With",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  });

  if (origin && origin === CONFIG.ALLOWED_ORIGIN) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return headers;
}

function handleOptions(request) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== CONFIG.ALLOWED_ORIGIN) {
    return new Response(null, { status: 403, headers: { "Vary": "Origin" } });
  }
  return new Response(null, { status: 204, headers: getCORSHeaders(request) });
}

async function getFirebaseIdentity(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new APIError(401, "A Firebase ID token is required.");

  const apiKey = CONFIG.FIREBASE_WEB_API_KEY;
  if (!apiKey) throw new APIError(500, "Firebase Web API key is not configured.");

  let response;
  try {
    response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: match[1] })
      }
    );
  } catch {
    throw new APIError(502, "Unable to verify Firebase authentication.");
  }

  const result = await response.json().catch(() => ({}));
  const firebaseError = String(result?.error?.message || "").toUpperCase();
  const user = Array.isArray(result.users) ? result.users[0] : null;

  // Distinguish a bad/blocked Web API key from an expired user token.
  // This makes production authentication failures diagnosable instead of
  // reporting every Firebase Identity Toolkit error as an expired session.
  if (!response.ok) {
    if (firebaseError.includes("API_KEY_INVALID") ||
        firebaseError.includes("API_KEY_SERVICE_BLOCKED") ||
        firebaseError.includes("API_KEY_HTTP_REFERRER_BLOCKED")) {
      throw new APIError(500, "Firebase Web API key is invalid or restricted. Check the API key in worker.js and its Google Cloud API/referrer restrictions.");
    }
    if (firebaseError.includes("INVALID_ID_TOKEN") ||
        firebaseError.includes("USER_NOT_FOUND") ||
        firebaseError.includes("USER_DISABLED") ||
        firebaseError.includes("TOKEN_EXPIRED")) {
      throw new APIError(401, "Firebase session is invalid or expired. Sign out and sign in again.");
    }
    console.error("Firebase Identity Toolkit lookup failed:", firebaseError || response.status);
    throw new APIError(502, "Firebase authentication verification failed. Check the Firebase Identity Toolkit API and Worker logs.");
  }

  if (!user || !user.localId) {
    throw new APIError(401, "Firebase session is invalid or expired. Sign out and sign in again.");
  }

  return {
    uid: user.localId,
    email: normalizeEmail(user.email),
    emailVerified: user.emailVerified === true
  };
}

async function authenticateMember(request, env) {
  const identity = await getFirebaseIdentity(request, env);
  const stored = await firestoreGet(env, CONFIG.COLLECTIONS.USERS, identity.uid);
  return {
    ...identity,
    profile: stored?.data || {},
    profileUpdateTime: stored?.updateTime || null
  };
}

const STAFF_ROLE_PERMISSIONS = Object.freeze({
  finance: ["/api/admin/dashboard", "/api/admin/overview", "/api/admin/registration-payments", "/api/admin/withdrawals", "/api/admin/transactions"],
  support: ["/api/admin/dashboard", "/api/admin/overview", "/api/admin/support-tickets", "/api/admin/notifications"],
  operations: ["/api/admin/dashboard", "/api/admin/overview", "/api/admin/referrals", "/api/admin/tasks", "/api/admin/task-submissions", "/api/admin/users"],
  technical: ["/api/admin/dashboard", "/api/admin/overview", "/api/admin/system", "/api/admin/activity-logs"],
  general_manager: ["/api/admin/dashboard", "/api/admin/overview"],
  human_resources: ["/api/admin/dashboard", "/api/admin/overview"],
  marketing: ["/api/admin/dashboard", "/api/admin/overview"],
  audit: ["/api/admin/dashboard", "/api/admin/overview", "/api/admin/activity-logs"]
});

async function authenticateAdmin(request, env) {
  const identity = await getFirebaseIdentity(request, env);
  // The platform owner must also have a verified Firebase email.
  if (!identity.emailVerified) {
    throw new APIError(403, "Verify your email address before using the admin panel.");
  }
  if (identity.email === normalizeEmail(CONFIG.ADMIN_EMAIL)) {
    return { ...identity, role: "owner", permissions: ["*"] };
  }
  const staffId = encodeURIComponent(identity.email);
  const staff = await firestoreGet(env, "admin_staff", staffId);
  if (!staff || staff.data?.active !== true) {
    throw new APIError(403, "Administrator access is not permitted.");
  }
  const role = String(staff.data.role || "");
  const allowed = STAFF_ROLE_PERMISSIONS[role] || [];
  const path = new URL(request.url).pathname;
  const matches = allowed.some(prefix => path === prefix || path.startsWith(prefix + "/"));
  if (!matches) throw new APIError(403, "Your staff role does not have permission for this section.");

  // Route access alone is not enough: enforce HTTP-method permissions too.
  // Staff may read their assigned admin sections. Support staff may also
  // update support tickets; all other administrative mutations remain owner-only.
  const method = request.method.toUpperCase();
  const supportTicketUpdate = role === "support" && method === "PATCH" &&
    /^\/api\/admin\/support-tickets\/[^/]+$/.test(path);
  if (method !== "GET" && !supportTicketUpdate) {
    throw new APIError(403, "Your staff role is read-only for this operation.");
  }
  return { ...identity, role, staffName: staff.data.name || identity.email, permissions: allowed };
}

async function getAdminStaff(request, env) {
  const actor = await getFirebaseIdentity(request, env);
  if (actor.email !== normalizeEmail(CONFIG.ADMIN_EMAIL) || !actor.emailVerified) throw new APIError(403, "Only the verified platform owner can manage staff.");
  const staff = await firestoreList(env, "admin_staff", 500);
  return jsonResponse({ staff: staff.map(({_updateTime, ...x}) => x), ownerEmail: CONFIG.ADMIN_EMAIL });
}

async function createAdminStaff(request, env) {
  const actor = await getFirebaseIdentity(request, env);
  if (actor.email !== normalizeEmail(CONFIG.ADMIN_EMAIL) || !actor.emailVerified) throw new APIError(403, "Only the verified platform owner can add staff.");
  const body = await readJSON(request);
  const email = normalizeEmail(body.email);
  const role = String(body.role || "");
  const name = String(body.name || "").trim().slice(0, 100);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new APIError(400, "Enter a valid staff email address.");
  if (email === normalizeEmail(CONFIG.ADMIN_EMAIL)) throw new APIError(400, "The owner account cannot be added as staff.");
  if (!Object.prototype.hasOwnProperty.call(STAFF_ROLE_PERMISSIONS, role)) throw new APIError(400, "Choose a valid staff role.");
  const record = { email, name, role, active: true, emailVerified: false, emailVerifiedAt: null, createdAt: new Date().toISOString(), createdBy: actor.email, updatedAt: new Date().toISOString() };
  await firestoreSafeCreate(env, "admin_staff", email, record);
  await createAdminLog(env, actor.uid, "staff_created", email, { role, name, actorEmail: actor.email });
  return jsonResponse({ success: true, staff: record }, 201);
}

async function getAdminStaffMonitor(request, env) {
  const actor = await getFirebaseIdentity(request, env);
  if (actor.email !== normalizeEmail(CONFIG.ADMIN_EMAIL) || !actor.emailVerified) throw new APIError(403, "Only the verified platform owner can monitor staff.");
  const [staff, tasks, attendance, messages, logs] = await Promise.all([
    firestoreList(env, "admin_staff", 500), firestoreGetAll(env, "staff_tasks"),
    firestoreGetAll(env, "staff_attendance"), firestoreGetAll(env, "staff_messages"),
    firestoreGetAll(env, "admin_activity_logs").catch(() => [])
  ]);
  const members = staff.map(({_updateTime, ...s}) => {
    const email = String(s.email || "").toLowerCase();
    const ownTasks = tasks.filter(t => String(t.staffEmail || "").toLowerCase() === email);
    const ownAttendance = attendance.filter(x => String(x.staffEmail || "").toLowerCase() === email);
    const ownMessages = messages.filter(x => String(x.staffEmail || "").toLowerCase() === email);
    const ownLogs = logs.filter(x => String(x.actorEmail || x.actor || "").toLowerCase() === email);
    return {...s, monitor:{totalTasks:ownTasks.length, pendingTasks:ownTasks.filter(t=>t.status!=="completed").length, completedTasks:ownTasks.filter(t=>t.status==="completed").length, attendanceDays:ownAttendance.length, messages:ownMessages.length, lastActivity:ownLogs.sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||""))[0]?.createdAt || s.lastLoginAt || null}};
  });
  return jsonResponse({success:true,staff:members,tasks:tasks.sort((a,b)=>(b.updatedAt||b.createdAt||"").localeCompare(a.updatedAt||a.createdAt||"")).slice(0,300),attendance:attendance.sort((a,b)=>(b.updatedAt||"").localeCompare(a.updatedAt||"")).slice(0,300)});
}
async function assignAdminStaffTask(request, env) {
  const actor = await getFirebaseIdentity(request, env);
  if (actor.email !== normalizeEmail(CONFIG.ADMIN_EMAIL) || !actor.emailVerified) throw new APIError(403, "Only the verified platform owner can assign staff tasks.");
  const b = await readJSON(request); const email = normalizeEmail(b.staffEmail);
  const staff = await firestoreGet(env, "admin_staff", email);
  if (!staff || staff.data?.active !== true) throw new APIError(404, "An active staff account is required.");
  const title = String(b.title||"").trim().slice(0,120), details = String(b.details||"").trim().slice(0,1000);
  if (!title) throw new APIError(400, "Task title is required.");
  const now = new Date().toISOString(), id = crypto.randomUUID();
  const task = {id,title,details,status:"pending",staffEmail:email,staffName:staff.data.name||email,assignedBy:actor.email,assignedAt:now,createdAt:now,updatedAt:now,source:"admin_assignment",dueDate:String(b.dueDate||"").slice(0,10)||null};
  await firestoreSafeCreate(env,"staff_tasks",id,task);
  await createAdminLog(env,actor.uid,"staff_task_assigned",email,{taskId:id,title,assignedBy:actor.email});
  return jsonResponse({success:true,task},201);
}

async function updateAdminStaff(request, env, email) {
  const actor = await getFirebaseIdentity(request, env);
  if (actor.email !== normalizeEmail(CONFIG.ADMIN_EMAIL) || !actor.emailVerified) throw new APIError(403, "Only the verified platform owner can update staff.");
  const body = await readJSON(request);
  const key = decodeURIComponent(email);
  const current = await firestoreGet(env, "admin_staff", key);
  if (!current) throw new APIError(404, "Staff account was not found.");
  const updates = { active: body.active === undefined ? current.data.active === true : body.active === true, updatedAt: new Date().toISOString(), updatedBy: actor.email };
  if (body.role !== undefined) {
    if (!Object.prototype.hasOwnProperty.call(STAFF_ROLE_PERMISSIONS, body.role)) throw new APIError(400, "Choose a valid staff role.");
    updates.role = body.role;
  }
  if (body.name !== undefined) updates.name = String(body.name).trim().slice(0, 100);
  await firestoreUpdate(env, "admin_staff", key, updates, current.updateTime);
  await createAdminLog(env, actor.uid, "staff_updated", key, { ...updates, actorEmail: actor.email });
  return jsonResponse({ success: true, email: key, ...updates });
}
 /* =========================================================
   PART 2/9 — FIREBASE AUTHENTICATION
   AND FIRESTORE CONNECTION
========================================================= */

/* =========================================================
   SERVICE ACCOUNT CACHE
========================================================= */

let serviceAccountCache = null;

let googleAccessTokenCache = {
  token: null,
  expiresAt: 0
};


/* =========================================================
   READ FIREBASE SERVICE ACCOUNT
========================================================= */

function getServiceAccount(env) {

  if (serviceAccountCache) {
    return serviceAccountCache;
  }

  const raw = env.FIREBASE_SERVICE_ACCOUNT;

  if (!raw) {
    throw new APIError(
      500,
      "FIREBASE_SERVICE_ACCOUNT secret is missing."
    );
  }

  let account;

  try {

    account = typeof raw === "string"
      ? JSON.parse(raw)
      : raw;

  } catch {

    throw new APIError(
      500,
      "Firebase service account JSON is invalid."
    );

  }

  if (
    !account.client_email ||
    !account.private_key
  ) {

    throw new APIError(
      500,
      "Firebase service account credentials are incomplete."
    );

  }

  if (
    account.project_id &&
    account.project_id !== CONFIG.FIREBASE_PROJECT_ID
  ) {

    throw new APIError(
      500,
      "Firebase service account project mismatch."
    );

  }

  serviceAccountCache = account;

  return account;

}


/* =========================================================
   BASE64URL ENCODING
========================================================= */

function base64UrlEncode(bytes) {

  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");

}


function stringToBase64Url(value) {

  const bytes = new TextEncoder().encode(value);

  return base64UrlEncode(bytes);

}


/* =========================================================
   IMPORT RSA PRIVATE KEY
========================================================= */

async function importPrivateKey(privateKeyPem) {

  const pem = privateKeyPem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");

  const binary = atob(pem);

  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return crypto.subtle.importKey(
    "pkcs8",
    bytes.buffer,
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256"
    },
    false,
    ["sign"]
  );

}


/* =========================================================
   CREATE GOOGLE SERVICE ACCOUNT JWT
========================================================= */

async function createGoogleJWT(env) {

  const account = getServiceAccount(env);

  const now = Math.floor(Date.now() / 1000);

  const header = {
    alg: "RS256",
    typ: "JWT"
  };

  const payload = {
    iss: account.client_email,

    scope:
      "https://www.googleapis.com/auth/datastore",

    aud:
      "https://oauth2.googleapis.com/token",

    iat: now,

    exp: now + 3600
  };

  const encodedHeader =
    stringToBase64Url(
      JSON.stringify(header)
    );

  const encodedPayload =
    stringToBase64Url(
      JSON.stringify(payload)
    );

  const unsignedToken =
    `${encodedHeader}.${encodedPayload}`;

  const privateKey = await importPrivateKey(
    account.private_key
  );

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(unsignedToken)
  );

  const encodedSignature =
    base64UrlEncode(
      new Uint8Array(signature)
    );

  return (
    `${unsignedToken}.${encodedSignature}`
  );

}


/* =========================================================
   GET GOOGLE OAUTH ACCESS TOKEN
========================================================= */

async function getGoogleAccessToken(env) {

  const now = Date.now();

  if (
    googleAccessTokenCache.token &&
    googleAccessTokenCache.expiresAt > now + 60000
  ) {

    return googleAccessTokenCache.token;

  }

  const assertion = await createGoogleJWT(env);

  const response = await fetch(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/x-www-form-urlencoded"
      },

      body: new URLSearchParams({
        grant_type:
          "urn:ietf:params:oauth:grant-type:jwt-bearer",

        assertion
      })
    }
  );

  const data = await response.json();

  if (!response.ok || !data.access_token) {

    console.error(
      "Google OAuth error:",
      data.error || response.status
    );

    throw new APIError(
      502,
      "Unable to authenticate with Google services."
    );

  }

  googleAccessTokenCache = {
    token: data.access_token,

    expiresAt:
      now + Number(data.expires_in || 3600) * 1000
  };

  return data.access_token;

}


/* =========================================================
   SHARED SORTING HELPERS
========================================================= */

function sortNewest(a, b) {
  const getTime = (item) => {
    const value = item?.createdAt ?? item?.created_at ??
      item?.timestamp ?? item?.updatedAt ?? item?.date ?? 0;
    if (typeof value === "number") return value;
    if (value && typeof value === "object" && value.seconds != null) {
      return Number(value.seconds) * 1000;
    }
    const parsed = Date.parse(String(value));
    return Number.isFinite(parsed) ? parsed : 0;
  };
  return getTime(b) - getTime(a);
}

/* =========================================================
   FIRESTORE REST PATHS AND VALUE SERIALIZATION
========================================================= */

function firestoreCollectionURL(collection) {
  const collectionId = String(collection || "").trim();
  if (!collectionId || collectionId.includes("/")) {
    throw new APIError(500, "Invalid Firestore collection name.");
  }
  return `https://firestore.googleapis.com/v1/projects/${CONFIG.FIREBASE_PROJECT_ID}/databases/(default)/documents/${encodeURIComponent(collectionId)}`;
}

function firestoreDocumentName(collection, documentId) {
  const collectionId = String(collection || "").trim();
  const id = String(documentId || "").trim();
  if (!collectionId || collectionId.includes("/") || !id || id.includes("/")) {
    throw new APIError(500, "Invalid Firestore document path.");
  }
  return `projects/${CONFIG.FIREBASE_PROJECT_ID}/databases/(default)/documents/${encodeURIComponent(collectionId)}/${encodeURIComponent(id)}`;
}

function encodeFirestoreValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return { nullValue: null };
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  }
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(encodeFirestoreValue) } };
  }
  if (typeof value === "object") {
    const fields = {};
    for (const [key, item] of Object.entries(value)) {
      if (item !== undefined) fields[key] = encodeFirestoreValue(item);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

function encodeFirestoreFields(data) {
  const fields = {};
  for (const [key, value] of Object.entries(data || {})) {
    if (value !== undefined) fields[key] = encodeFirestoreValue(value);
  }
  return fields;
}

function decodeFirestoreValue(value) {
  if (!value || typeof value !== "object") return null;
  if (Object.prototype.hasOwnProperty.call(value, "nullValue")) return null;
  if (Object.prototype.hasOwnProperty.call(value, "stringValue")) return value.stringValue;
  if (Object.prototype.hasOwnProperty.call(value, "booleanValue")) return value.booleanValue;
  if (Object.prototype.hasOwnProperty.call(value, "integerValue")) return Number(value.integerValue);
  if (Object.prototype.hasOwnProperty.call(value, "doubleValue")) return Number(value.doubleValue);
  if (Object.prototype.hasOwnProperty.call(value, "timestampValue")) return value.timestampValue;
  if (Object.prototype.hasOwnProperty.call(value, "referenceValue")) return value.referenceValue;
  if (Object.prototype.hasOwnProperty.call(value, "bytesValue")) return value.bytesValue;
  if (Object.prototype.hasOwnProperty.call(value, "geoPointValue")) return value.geoPointValue;
  if (value.arrayValue) return (value.arrayValue.values || []).map(decodeFirestoreValue);
  if (value.mapValue) return decodeFirestoreFields(value.mapValue.fields || {});
  return null;
}

function decodeFirestoreFields(fields) {
  const decoded = {};
  for (const [key, value] of Object.entries(fields || {})) {
    decoded[key] = decodeFirestoreValue(value);
  }
  return decoded;
}

function decodeFirestoreDocument(document) {
  return decodeFirestoreFields(document?.fields || {});
}


/* =========================================================
   FIRESTORE REQUEST
========================================================= */

async function firestoreRequest(
  env,
  url,
  options = {}
) {

  const accessToken =
    await getGoogleAccessToken(env);

  const headers = new Headers(
    options.headers || {}
  );

  headers.set(
    "Authorization",
    `Bearer ${accessToken}`
  );

  headers.set(
    "Content-Type",
    "application/json"
  );

  const response = await fetch(
    url,
    {
      ...options,
      headers
    }
  );

  const text = await response.text();

  let data = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!response.ok) {

    console.error(
      "Firestore request failed:",
      response.status,
      data.error?.message || ""
    );

    throw new APIError(
      response.status,
      data.error?.message ||
        "Firestore request failed."
    );

  }

  return data;

}/* =========================================================
   FIRESTORE GET DOCUMENT
========================================================= */

async function firestoreGet(
  env,
  collection,
  documentId
) {

  const url =
    `${firestoreCollectionURL(collection)}/` +
    encodeURIComponent(documentId);

  try {

    const document = await firestoreRequest(
      env,
      url,
      {
        method: "GET"
      }
    );

    return {
      data: decodeFirestoreDocument(document),
      updateTime: document.updateTime,
      createTime: document.createTime
    };

  } catch (error) {

    if (
      error instanceof APIError &&
      error.status === 404
    ) {
      return null;
    }

    throw error;

  }

}


/* =========================================================
   FIRESTORE LIST COLLECTION
========================================================= */

async function firestoreList(
  env,
  collection,
  pageSize = 100
) {

  const size = Math.min(
    Math.max(Number(pageSize) || 100, 1),
    1000
  );

  const url =
    `${firestoreCollectionURL(collection)}` +
    `?pageSize=${size}`;

  const response = await firestoreRequest(
    env,
    url,
    {
      method: "GET"
    }
  );

  return (
    response.documents || []
  ).map(document => {

    const decoded =
      decodeFirestoreDocument(document);

    return {
      ...decoded,
      _updateTime: document.updateTime
    };

  });

}


/* =========================================================
   FIRESTORE GET ALL DOCUMENTS
========================================================= */

async function firestoreGetAll(
  env,
  collection
) {

  let documents = [];
  let nextPageToken = null;
  let pageCount = 0;

  do {

    const params = new URLSearchParams();

    params.set("pageSize", "1000");

    if (nextPageToken) {
      params.set("pageToken", nextPageToken);
    }

    const url =
      `${firestoreCollectionURL(collection)}?${params}`;

    const response = await firestoreRequest(
      env,
      url,
      {
        method: "GET"
      }
    );

    const pageDocuments =
      response.documents || [];

    documents.push(
      ...pageDocuments.map(document => {

        const decoded =
          decodeFirestoreDocument(document);

        const documentId = String(document.name || "").split("/").pop();
        return {
          ...decoded,
          id: documentId,
          _updateTime: document.updateTime
        };

      })
    );

    nextPageToken =
      response.nextPageToken || null;

    pageCount++;

  } while (
    nextPageToken &&
    pageCount < 20
  );

  if (nextPageToken) {
    throw new APIError(
      500,
      "Firestore collection exceeds the supported retrieval limit."
    );
  }

  return documents;

}


/* =========================================================
   FIRESTORE COMMIT
========================================================= */

async function firestoreCommit(
  env,
  writes
) {

  if (!Array.isArray(writes) || writes.length === 0) {
    throw new APIError(
      400,
      "Firestore commit requires at least one write."
    );
  }

  const url =
    `https://firestore.googleapis.com/v1/` +
    `projects/${CONFIG.FIREBASE_PROJECT_ID}` +
    `/databases/(default)/documents:commit`;

  return firestoreRequest(
    env,
    url,
    {
      method: "POST",
      body: JSON.stringify({ writes })
    }
  );

}


/* =========================================================
   FIRESTORE CREATE DOCUMENT
========================================================= */

async function firestoreCreate(
  env,
  collection,
  documentId,
  data
) {

  const name = firestoreDocumentName(
    collection,
    documentId
  );

  const write = {
    update: {
      name,
      fields: encodeFirestoreFields(data)
    },

    currentDocument: {
      exists: false
    }
  };

  await firestoreCommit(env, [write]);

  return {
    id: documentId,
    ...data
  };

}


/* =========================================================
   FIRESTORE UPDATE DOCUMENT
========================================================= */

async function firestoreUpdate(
  env,
  collection,
  documentId,
  data,
  updateTime
) {

  if (!updateTime) {
    throw new APIError(
      400,
      "Firestore update requires an updateTime precondition."
    );
  }

  const name = firestoreDocumentName(
    collection,
    documentId
  );

  const write = {
    update: {
      name,
      fields: encodeFirestoreFields(data)
    },

    updateMask: {
      fieldPaths: Object.keys(data)
    },

    currentDocument: {
      updateTime
    }
  };

  await firestoreCommit(env, [write]);

  return {
    id: documentId,
    ...data
  };

}


/* =========================================================
   FIRESTORE SAFE CREATE
========================================================= */

async function firestoreSafeCreate(
  env,
  collection,
  documentId,
  data
) {

  try {

    return await firestoreCreate(
      env,
      collection,
      documentId,
      data
    );

  } catch (error) {

    if (
      error instanceof APIError &&
      error.status === 409
    ) {
      throw new APIError(
        409,
        "This record already exists."
      );
    }

    throw error;

  }

}


/* =========================================================
   FIRESTORE UPDATE IF UNCHANGED
========================================================= */

async function firestoreUpdateIfUnchanged(
  env,
  collection,
  documentId,
  data,
  updateTime
) {

  return firestoreUpdate(
    env,
    collection,
    documentId,
    data,
    updateTime
  );

}


/* =========================================================
   FIRESTORE DELETE DOCUMENT
========================================================= */

async function firestoreDelete(
  env,
  collection,
  documentId,
  updateTime
) {

  if (!updateTime) {
    throw new APIError(
      400,
      "Firestore delete requires an updateTime precondition."
    );
  }

  const name = firestoreDocumentName(
    collection,
    documentId
  );

  await firestoreCommit(
    env,
    [
      {
        delete: name,

        currentDocument: {
          updateTime
        }
      }
    ]
  );

  return true;

}/* =========================================================
PART 3/9 — BALANCES & FINANCIAL OPERATIONS
========================================================= */

/* =========================================================
BALANCE HELPERS
========================================================= */

function getCashBalance(user) {
  const value = Number(user.cashBalance || 0);

  return Number.isFinite(value) && value >= 0
    ? value
    : 0;
}

function getPointsBalance(user) {
  const value = Number(
    user.entertainmentPoints ??
    user.pointsBalance ??
    0
  );

  return Number.isFinite(value) && value >= 0
    ? value
    : 0;
}

function assertPositiveAmount(amount, label = "Amount") {
  const value = Number(amount);

  if (!Number.isFinite(value) || value <= 0) {
    throw new APIError(
      400,
      `${label} must be greater than zero.`
    );
  }

  return value;
}

/* =========================================================
TRANSACTION RECORD
========================================================= */

async function createTransaction(env, data) {
  const transactionId = generateId();

  const transaction = {
    uid: data.uid,
    type: data.type,
    amount: Number(data.amount || 0),
    currency: data.currency || CONFIG.CURRENCY,
    status: data.status || "completed",
    description: safeString(data.description || "", 500),
    referenceId: data.referenceId || null,
    createdAt: nowISO()
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.TRANSACTIONS,
    transactionId,
    transaction
  );

  return {
    id: transactionId,
    ...transaction
  };
}

/* =========================================================
ATOMIC BALANCE CREDIT
========================================================= */

async function creditCashBalance(
  env,
  uid,
  amount,
  details = {}
) {
  amount = assertPositiveAmount(amount);

  const userResult = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!userResult) {
    throw new APIError(404, "Member account not found.");
  }

  const user = userResult.data;
  const currentBalance = getCashBalance(user);
  const newBalance = currentBalance + amount;
  const transactionId = generateId();
  const now = nowISO();

  const updatedUser = {
    ...user,
    cashBalance: newBalance,
    updatedAt: now
  };

  const transaction = {
    uid,
    type: details.type || "credit",
    amount,
    currency: CONFIG.CURRENCY,
    status: "completed",
    description: details.description || "Wallet credit",
    referenceId: details.referenceId || null,
    createdAt: now
  };

  await firestoreCommit(env, [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields(updatedUser)
      },
      currentDocument: {
        updateTime: userResult.updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ]);

  return {
    previousBalance: currentBalance,
    newBalance,
    creditedAmount: amount,
    transactionId
  };
}

/* =========================================================
ATOMIC BALANCE DEBIT
========================================================= */

async function debitCashBalance(
  env,
  uid,
  amount,
  details = {}
) {
  amount = assertPositiveAmount(amount);

  const userResult = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!userResult) {
    throw new APIError(404, "Member account not found.");
  }

  const user = userResult.data;
  const currentBalance = getCashBalance(user);

  if (currentBalance < amount) {
    throw new APIError(400, "Insufficient wallet balance.");
  }

  const newBalance = currentBalance - amount;
  const transactionId = generateId();
  const now = nowISO();

  const updatedUser = {
    ...user,
    cashBalance: newBalance,
    updatedAt: now
  };

  const transaction = {
    uid,
    type: details.type || "debit",
    amount,
    currency: CONFIG.CURRENCY,
    status: "completed",
    description: details.description || "Wallet debit",
    referenceId: details.referenceId || null,
    createdAt: now
  };

  await firestoreCommit(env, [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields(updatedUser)
      },
      currentDocument: {
        updateTime: userResult.updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ]);

  return {
    previousBalance: currentBalance,
    newBalance,
    debitedAmount: amount,
    transactionId
  };
}

/* =========================================================
ATOMIC POINTS CREDIT
========================================================= */

async function creditEntertainmentPoints(
  env,
  uid,
  points,
  details = {}
) {
  points = assertPositiveAmount(points, "Points");

  const userResult = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!userResult) {
    throw new APIError(404, "Member account not found.");
  }

  const user = userResult.data;
  const currentPoints = getPointsBalance(user);
  const newPoints = currentPoints + points;
  const transactionId = generateId();
  const now = nowISO();

  const updatedUser = {
    ...user,
    entertainmentPoints: newPoints,
    updatedAt: now
  };

  const transaction = {
    uid,
    type: details.type || "points_reward",
    amount: points,
    currency: CONFIG.POINTS_CURRENCY,
    status: "completed",
    description:
      details.description || "Entertainment points reward",
    referenceId: details.referenceId || null,
    createdAt: now
  };

  await firestoreCommit(env, [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields(updatedUser)
      },
      currentDocument: {
        updateTime: userResult.updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ]);

  return {
    previousPoints: currentPoints,
    newPoints,
    creditedPoints: points,
    transactionId
  };
}

/* =========================================================
ATOMIC REFUND
========================================================= */

async function refundCashBalance(
  env,
  uid,
  amount,
  referenceId,
  description = "Refund"
) {
  amount = assertPositiveAmount(amount);

  const userResult = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!userResult) {
    throw new APIError(404, "Member account not found.");
  }

  const user = userResult.data;
  const newBalance = getCashBalance(user) + amount;
  const transactionId = generateId();
  const now = nowISO();

  const updatedUser = {
    ...user,
    cashBalance: newBalance,
    updatedAt: now
  };

  const transaction = {
    uid,
    type: "refund",
    amount,
    currency: CONFIG.CURRENCY,
    status: "completed",
    description,
    referenceId: referenceId || null,
    createdAt: now
  };

  await firestoreCommit(env, [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields(updatedUser)
      },
      currentDocument: {
        updateTime: userResult.updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ]);

  return {
    refundedAmount: amount,
    newBalance,
    transactionId
  };
}

/* =========================================================
CHECK MEMBER ACCOUNT ELIGIBILITY
========================================================= */

function assertMemberCanTransact(user) {
  const status = String(
    user.status ||
    user.accountStatus ||
    "pending"
  ).toLowerCase();

  if (status !== "active") {
    throw new APIError(
      403,
      "Your account must be active to perform this operation."
    );
  }

  if (
    user.paymentStatus !== "approved" ||
    user.registrationStatus !== "approved"
  ) {
    throw new APIError(
      403,
      "Your registration payment has not been approved."
    );
  }
}

/* =========================================================
REFERRAL CODE GENERATOR
========================================================= */

function generateReferralCode() {
  const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "GT";

  const randomValues = crypto.getRandomValues(
    new Uint8Array(10)
  );

  for (const value of randomValues) {
    code += characters[value % characters.length];
  }

  return code;
}

/* =========================================================
REFERRAL CODE VALIDATION
========================================================= */

function validateReferralCode(code) {
  const normalized = String(code || "")
    .trim()
    .toUpperCase();

  if (!/^GT[A-Z0-9]{10}$/.test(normalized)) {
    throw new APIError(
      400,
      "Invalid referral code."
    );
  }

  return normalized;
}

/* =========================================================
GET REFERRAL OWNER
========================================================= */

async function getReferralOwner(env, referralCode) {
  const code = validateReferralCode(referralCode);

  const result = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.REFERRAL_CODES,
    code
  );

  if (!result) {
    throw new APIError(
      404,
      "Referral code not found."
    );
  }

  const ownerUid = result.data.uid;

  if (!ownerUid) {
    throw new APIError(
      500,
      "Referral code has no valid owner."
    );
  }

  return {
    uid: ownerUid,
    code
  };
}

/* =========================================================
REFERRAL LEVEL HELPERS
========================================================= */

function getReferralCommission(level) {
  return Number(
    CONFIG.REFERRAL_COMMISSIONS[level] || 0
  );
}

/* =========================================================
UNIQUE TRANSACTION REFERENCE
========================================================= */

function generateTransactionReference(prefix = "GT") {
  const randomPart = generateId()
    .replace(/-/g, "")
    .slice(0, 16)
    .toUpperCase();

  return `${prefix}-${Date.now()}-${randomPart}`;
}

/* =========================================================
PART 3 COMPLETE
NEXT: PART 4/9 — MEMBER REGISTRATION,
PROFILE AND DASHBOARD
========================================================= *//* =========================================================
PART 4/9 — MEMBER OPERATIONS
========================================================= */

/* =========================================================
1. MEMBER REGISTRATION
========================================================= */

async function registerMember(request, env) {
  const identity = await authenticateMember(request, env);
  const body = await readJSON(request);

  const uid = identity.uid;

  const email = String(
    body.email || identity.email || ""
  ).trim().toLowerCase();

  const fullName = String(
    body.fullName || body.name || ""
  ).trim();

  const phone = String(body.phone || "")
    .trim()
    .replace(/\s+/g, "");

  const suppliedReferralCode = String(
    body.referralCode || body.sponsorCode || ""
  ).trim().toUpperCase();

  if (!fullName || fullName.length < 2) {
    throw new APIError("Please enter your full name.", 400);
  }

  if (!email) {
    throw new APIError("A valid email address is required.", 400);
  }

  if (
    identity.email &&
    identity.email.toLowerCase() !== email
  ) {
    throw new APIError(
      "The submitted email does not match your authenticated account.",
      403
    );
  }

  if (!phone) {
    throw new APIError("A phone number is required.", 400);
  }

  const existingProfile = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (existingProfile) {
    throw new APIError(
      "This account is already registered.",
      409
    );
  }

  // A valid, linked sponsor referral code is mandatory for every registration.
  if (!suppliedReferralCode) {
    throw new APIError(400, "A referral code is required to create an account.");
  }

  const referralOwner = await getReferralOwner(env, suppliedReferralCode);
  const candidateUid = String(referralOwner.uid || "").trim();
  const looksLikeRealUid = candidateUid.length >= 6 &&
    candidateUid.length <= 128 && /^[A-Za-z0-9_-]+$/.test(candidateUid);

  if (!looksLikeRealUid) {
    throw new APIError(400, "This referral code is not linked to a valid member.");
  }
  if (candidateUid === uid) {
    throw new APIError(400, "You cannot use your own referral code.");
  }

  const sponsorProfile = await firestoreGet(env, CONFIG.COLLECTIONS.USERS, candidateUid);
  if (!sponsorProfile) {
    throw new APIError(400, "This referral code is not linked to an existing member.");
  }
  if (["suspended", "blocked", "banned"].includes(String(sponsorProfile.status || sponsorProfile.data?.status || "").toLowerCase())) {
    throw new APIError(400, "This referral account cannot be used.");
  }

  const sponsorUid = candidateUid;
  const linkedReferralCode = referralOwner.code;

  const referralCode = generateReferralCode();
  const now = new Date().toISOString();

  const profile = {
    uid,
    fullName,
    name: fullName,
    email,
    phone,
    role: "member",
    status: "pending",
    accountStatus: "pending",
    registrationStatus: "pending",
    paymentStatus: "pending",
    registrationFee: CONFIG.REGISTRATION_FEE,
    cashBalance: 0,
    entertainmentPoints: 0,
    pointsBalance: 0,
    referralCode,
    sponsorUid,
    sponsorCode: linkedReferralCode,
    createdAt: now,
    updatedAt: now
  };

  const referralCodeDocument = {
    uid,
    code: referralCode,
    createdAt: now
  };

  const writes = [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields(profile)
      },
      currentDocument: {
        exists: false
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.REFERRAL_CODES,
          referralCode
        ),
        fields: encodeFirestoreFields(referralCodeDocument)
      },
      currentDocument: {
        exists: false
      }
    }
  ];

  if (sponsorUid) {
    const referralId = `${sponsorUid}_${uid}`;

    const referralRecord = {
      sponsorUid,
      referredUid: uid,
      referralCode: linkedReferralCode,
      status: "pending",
      commissionStatus: "pending",
      createdAt: now,
      updatedAt: now
    };

    writes.push({
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.REFERRALS,
          referralId
        ),
        fields: encodeFirestoreFields(referralRecord)
      },
      currentDocument: {
        exists: false
      }
    });
  }

  await firestoreCommit(env, writes);

  // Registration now requires a verified sponsor, so there is no warning
  // fallback. Keep the response field explicit (never reference an
  // undeclared variable after the Firestore transaction has committed).
  const referralWarning = null;

  return successResponse({
    message: "Registration completed. Payment approval is required.",
    uid,
    referralCode,
    registrationFee: CONFIG.REGISTRATION_FEE,
    registrationStatus: "pending",
    paymentStatus: "pending",
    referralLinked: Boolean(sponsorUid),
    referralWarning,
    status: "pending"
  }, 201);
}


/* =========================================================
2. GET MEMBER PROFILE
========================================================= */

async function getMemberProfile(request, env) {
  const auth = await authenticateMember(request, env);
  const profile = auth.profile;

  return successResponse({
    profile: {
      uid: auth.uid,
      fullName: profile.fullName || profile.name || "",
      name: profile.name || profile.fullName || "",
      email: profile.email || auth.email || "",
      phone: profile.phone || "",
      role: profile.role || "member",
      status: profile.status || "pending",
      registrationStatus:
        profile.registrationStatus || "pending",
      paymentStatus:
        profile.paymentStatus || "pending",
      referralCode: profile.referralCode || "",
      sponsorCode: profile.sponsorCode || "",
      cashBalance: getCashBalance(profile),
      entertainmentPoints: getPointsBalance(profile),
      createdAt: profile.createdAt || null,
      updatedAt: profile.updatedAt || null
    }
  });
}


/* =========================================================
3. UPDATE MEMBER PROFILE
========================================================= */

async function updateMemberProfile(request, env) {
  const auth = await authenticateMember(request, env);
  const body = await readJSON(request);

  const allowedFields = {};

  if (body.fullName !== undefined || body.name !== undefined) {
    const fullName = String(
      body.fullName || body.name || ""
    ).trim();

    if (fullName.length < 2 || fullName.length > 100) {
      throw new APIError(
        "The name must contain between 2 and 100 characters.",
        400
      );
    }

    allowedFields.fullName = fullName;
    allowedFields.name = fullName;
  }

  if (body.phone !== undefined) {
    const phone = String(body.phone || "")
      .trim()
      .replace(/\s+/g, "");

    if (phone.length < 7 || phone.length > 20) {
      throw new APIError(
        "Please enter a valid phone number.",
        400
      );
    }

    allowedFields.phone = phone;
  }

  if (Object.keys(allowedFields).length === 0) {
    throw new APIError(
      "No valid profile information was provided.",
      400
    );
  }

  allowedFields.updatedAt = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.USERS,
    auth.uid,
    allowedFields,
    auth.profileUpdateTime
  );

  return successResponse({
    message: "Profile updated successfully.",
    updatedFields: Object.keys(allowedFields)
  });
}


/* =========================================================
4. MEMBER DASHBOARD
========================================================= */

async function getMemberDashboard(request, env) {
  const auth = await authenticateMember(request, env);

  const profile = auth.profile;
  const uid = auth.uid;

  const [
    allReferrals,
    allCommissions,
    allTransactions,
    allNotifications
  ] = await Promise.all([
    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.REFERRALS
    ),

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS
    ),

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.TRANSACTIONS
    ),

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.NOTIFICATIONS
    )
  ]);

  const referralRecords = allReferrals.filter(
    item => item.sponsorUid === uid
  ).sort(sortNewest);

  // The member dashboard expects an array of referral members. The old
  // response returned only aggregate counts, which made the UI display 0
  // referrals even when referral documents existed in Firestore.
  const referrals = await Promise.all(
    referralRecords.map(async referral => {
      const referredUid = String(referral.referredUid || '').trim();
      const referredDocument = referredUid
        ? await firestoreGet(env, CONFIG.COLLECTIONS.USERS, referredUid)
        : null;
      const referredProfile = referredDocument?.data || {};
      const status = String(
        referredProfile.status || referral.status || 'pending'
      ).toLowerCase();

      return {
        ...referral,
        uid: referredUid,
        name: referredProfile.fullName || referredProfile.name || 'Membre',
        fullName: referredProfile.fullName || referredProfile.name || 'Membre',
        email: referredProfile.email || '',
        status,
        accountStatus: status,
        paymentStatus: referredProfile.paymentStatus || referral.paymentStatus || 'pending',
        registrationStatus: referredProfile.registrationStatus || referral.registrationStatus || 'pending'
      };
    })
  );

  const commissions = allCommissions.filter(
    item =>
      item.referrerUid === uid ||
      item.sponsorUid === uid
  );

  const transactions = allTransactions
    .filter(item => item.uid === uid)
    .sort(sortNewest)
    .slice(0, 10);

  const notifications = allNotifications
    .filter(item =>
      item.uid === uid ||
      item.targetUid === uid ||
      item.audience === "all"
    )
    .sort(sortNewest)
    .slice(0, 10);

  const referralEarnings = commissions.reduce(
    (total, item) => {
      if (
        item.status === "approved" ||
        item.status === "paid"
      ) {
        return total + Number(item.amount || 0);
      }

      return total;
    },
    0
  );

  const today = kinshasaDateKey();

  const tasksToday = transactions.filter(item =>
    item.type === "task_reward" &&
    (item.createdAt && kinshasaDateKey(new Date(item.createdAt)) === today)
  ).length;

  return successResponse({
    user: {
      uid,
      fullName: profile.fullName || profile.name || "",
      email: profile.email || auth.email || "",
      phone: profile.phone || "",
      role: profile.role || "member",
      status: profile.status || "pending",
      registrationStatus:
        profile.registrationStatus || "pending",
      paymentStatus:
        profile.paymentStatus || "pending",
      referralCode: profile.referralCode || ""
    },

    balances: {
      cashBalance: getCashBalance(profile),
      entertainmentPoints: getPointsBalance(profile),
      referralEarnings
    },

    referrals,
    referralStats: {
      total: referrals.length,
      active: referrals.filter(item => item.status === "active").length,
      pending: referrals.filter(item => item.status !== "active").length
    },

    tasks: {
      completedToday: tasksToday,
      dailyLimit: CONFIG.DAILY_TASK_LIMIT,
      rewardPerTask: CONFIG.TASK_REWARD_POINTS
    },

    commissions: commissions
      .sort(sortNewest)
      .slice(0, 10),

    recentTransactions: transactions,
    notifications
  });
}/* =========================================================
5. SUBMIT REGISTRATION PAYMENT
========================================================= */
async function submitRegistrationPayment(request, env) {
  const auth = await authenticateMember(request, env);
  const body = await readJSON(request);
  const profile = auth.profile;

  if (
    profile.paymentStatus === "approved" &&
    profile.registrationStatus === "approved"
  ) {
    throw new APIError(
      "Your registration payment has already been approved.",
      409
    );
  }

  const method = String(body.method || "").trim();
  const payerName = safeString(body.payerName || "", 120).trim();
  const payerPhone = safeString(body.payerPhone || "", 40).trim();
  const proofDataUrl = safeString(body.proofDataUrl || "", 650000);

  const amount = Number(
    body.amount || CONFIG.REGISTRATION_FEE
  );

  if (!CONFIG.PAYMENT_METHODS.includes(method)) {
    throw new APIError(
      "The selected payment method is not supported.",
      400
    );
  }

  if (amount !== CONFIG.REGISTRATION_FEE) {
    throw new APIError(
      `The registration fee must be ${CONFIG.REGISTRATION_FEE} FC.`,
      400
    );
  }

  if (payerName.length < 2 || !/^\+?[0-9 ()-]{7,25}$/.test(payerPhone)) {
    throw new APIError("Enter the payer's full name and a valid mobile-money phone number.", 400);
  }
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(proofDataUrl) || proofDataUrl.length > 650000) {
    throw new APIError(400, "A valid compressed JPG payment screenshot (maximum about 475 KB) is required.");
  }

  const existingPayments = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS
  );

  const alreadyPending = existingPayments.some(item =>
    item.uid === auth.uid &&
    item.status === "pending"
  );

  if (alreadyPending) {
    throw new APIError(
      "You already have a registration payment awaiting review.",
      409
    );
  }

  const paymentId = crypto.randomUUID();
  const now = new Date().toISOString();

  const payment = {
    uid: auth.uid,
    userId: auth.uid,
    fullName: profile.fullName || profile.name || "",
    email: profile.email || auth.email || "",
    amount,
    currency: "FC",
    method,
    payerName,
    payerPhone,
    proofUrl: "",
    proofPath: "",
    proofDataUrl,
    status: "pending",
    type: "registration",
    createdAt: now,
    updatedAt: now
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
    paymentId,
    payment
  );

  return successResponse({
    message: "Registration payment submitted for review.",
    paymentId,
    amount,
    status: "pending"
  }, 201);
}

/* =========================================================
6. MEMBER REFERRALS
========================================================= */
async function getMemberReferrals(request, env) {
  const auth = await authenticateMember(request, env);

  const [
    allReferrals,
    allCommissions
  ] = await Promise.all([
    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.REFERRALS
    ),
    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS
    )
  ]);

  const referralRecords = allReferrals
    .filter(item => item.sponsorUid === auth.uid)
    .sort(sortNewest);

  const referrals = await Promise.all(
    referralRecords.map(async referral => {
      const referredUid = String(referral.referredUid || '').trim();
      const referredDocument = referredUid
        ? await firestoreGet(env, CONFIG.COLLECTIONS.USERS, referredUid)
        : null;
      const referredProfile = referredDocument?.data || {};
      const status = String(
        referredProfile.status || referral.status || 'pending'
      ).toLowerCase();
      return {
        ...referral,
        uid: referredUid,
        name: referredProfile.fullName || referredProfile.name || 'Membre',
        fullName: referredProfile.fullName || referredProfile.name || 'Membre',
        email: referredProfile.email || '',
        status,
        accountStatus: status,
        paymentStatus: referredProfile.paymentStatus || referral.paymentStatus || 'pending',
        registrationStatus: referredProfile.registrationStatus || referral.registrationStatus || 'pending'
      };
    })
  );

  const commissions = allCommissions
    .filter(item =>
      item.referrerUid === auth.uid ||
      item.sponsorUid === auth.uid
    )
    .sort(sortNewest);

  return successResponse({
    referralCode: auth.profile.referralCode || "",
    referrals,
    commissions,
    totals: {
      referrals: referrals.length,

      active: referrals.filter(
        item => item.status === "active"
      ).length,

      pending: referrals.filter(
        item => item.status === "pending"
      ).length,

      earned: commissions.reduce(
        (sum, item) =>
          ["approved", "paid"].includes(item.status)
            ? sum + Number(item.amount || 0)
            : sum,
        0
      )
    }
  });
}

/* =========================================================
7. CREATE DEPOSIT REQUEST
========================================================= */
async function createDepositRequest(request, env) {
  const auth = await authenticateMember(request, env);
  const body = await readJSON(request);

  assertMemberCanTransact(auth.profile);

  const amount = assertPositiveAmount(body.amount);
  const method = String(body.method || "").trim();

  const reference = String(
    body.reference || body.transactionReference || ""
  ).trim();

  if (!CONFIG.PAYMENT_METHODS.includes(method)) {
    throw new APIError(
      "The selected deposit method is not supported.",
      400
    );
  }

  if (!reference || reference.length < 3) {
    throw new APIError(
      "A valid transaction reference is required.",
      400
    );
  }

  const proofUrl = safeString(body.proofUrl || "", 2000);
  const proofPath = safeString(body.proofPath || "", 500);
  if (proofUrl) {
    let parsedProof;
    try { parsedProof = new URL(proofUrl); } catch { throw new APIError(400, "Invalid payment proof URL."); }
    if (parsedProof.protocol !== "https:" || parsedProof.hostname !== "firebasestorage.googleapis.com" || !proofPath.startsWith(`deposit-proofs/${auth.uid}/`)) {
      throw new APIError(400, "Payment proof must be uploaded to your secure Firebase folder.");
    }
  }
  const depositId = crypto.randomUUID();
  const now = new Date().toISOString();

  const deposit = {
    uid: auth.uid,
    userId: auth.uid,
    amount,
    currency: "FC",
    method,
    reference,
    proofUrl,
    proofPath,
    status: "pending",
    createdAt: now,
    updatedAt: now
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.DEPOSITS,
    depositId,
    deposit
  );

  return successResponse({
    message: "Deposit request submitted for admin review.",
    depositId,
    amount,
    status: "pending"
  }, 201);
}

/* =========================================================
8. GET MEMBER DEPOSITS
========================================================= */
async function getMemberDeposits(request, env) {
  const auth = await authenticateMember(request, env);

  const allDeposits = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.DEPOSITS
  );

  const deposits = allDeposits
    .filter(item => item.uid === auth.uid)
    .sort(sortNewest);

  return successResponse({
    deposits,
    total: deposits.length
  });
}

/* =========================================================
9. CREATE WITHDRAWAL REQUEST
========================================================= */
async function createWithdrawalRequest(request, env) {
  const auth = await authenticateMember(request, env);
  const body = await readJSON(request);

  assertMemberCanTransact(auth.profile);

  const amount = assertPositiveAmount(body.amount);

  if (amount < CONFIG.MIN_WITHDRAWAL) {
    throw new APIError(
      `The minimum withdrawal is ${CONFIG.MIN_WITHDRAWAL} FC.`,
      400
    );
  }

  const method = String(body.method || "").trim();

  if (!CONFIG.PAYMENT_METHODS.includes(method)) {
    throw new APIError(
      "The selected withdrawal method is not supported.",
      400
    );
  }

  const accountName = String(
    body.accountName || body.name || ""
  ).trim();

  const accountNumber = String(
    body.accountNumber || body.phone || ""
  ).trim();

  if (!accountName || !accountNumber) {
    throw new APIError(
      "The account holder name and account number are required.",
      400
    );
  }

  const withdrawalId = crypto.randomUUID();
  const transactionId = crypto.randomUUID();
  const now = new Date().toISOString();

  const withdrawal = {
    uid: auth.uid,
    userId: auth.uid,
    amount,
    currency: "FC",
    method,
    accountName,
    accountNumber,
    status: "pending",
    createdAt: now,
    updatedAt: now
  };

  const transaction = {
    uid: auth.uid,
    type: "withdrawal_request",
    direction: "debit",
    amount,
    currency: "FC",
    status: "pending",
    description: "Withdrawal request",
    referenceId: withdrawalId,
    createdAt: now
  };

  const currentBalance = getCashBalance(auth.profile);

  if (currentBalance < amount) {
    throw new APIError(
      "Insufficient wallet balance.",
      400
    );
  }

  const newBalance = currentBalance - amount;

  const updatedProfile = {
    cashBalance: newBalance,
    updatedAt: now
  };

  const writes = [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          auth.uid
        ),
        fields: encodeFirestoreFields(updatedProfile)
      },
      updateMask: {
        fieldPaths: ["cashBalance", "updatedAt"]
      },
      currentDocument: {
        updateTime: auth.profileUpdateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.WITHDRAWALS,
          withdrawalId
        ),
        fields: encodeFirestoreFields(withdrawal)
      },
      currentDocument: {
        exists: false
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ];

  await firestoreCommit(env, writes);

  return successResponse({
    message: "Withdrawal request submitted successfully.",
    withdrawalId,
    amount,
    remainingBalance: newBalance,
    status: "pending",
    note: "The transfer is processed manually after admin approval."
  }, 201);
}

/* =========================================================
10. GET MEMBER WITHDRAWALS
========================================================= */
async function getMemberWithdrawals(request, env) {
  const auth = await authenticateMember(request, env);

  const allWithdrawals = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS
  );

  const withdrawals = allWithdrawals
    .filter(item => item.uid === auth.uid)
    .sort(sortNewest);

  return successResponse({
    withdrawals,
    total: withdrawals.length
  });
}

/* =========================================================
11. GET MEMBER TRANSACTIONS
========================================================= */
async function getMemberTransactions(request, env) {
  const auth = await authenticateMember(request, env);

  const allTransactions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TRANSACTIONS
  );

  const transactions = allTransactions
    .filter(item => item.uid === auth.uid)
    .sort(sortNewest);

  return successResponse({
    transactions,
    total: transactions.length
  });
}

/* =========================================================
12. GET MEMBER NOTIFICATIONS
========================================================= */
async function getMemberNotifications(request, env) {
  const auth = await authenticateMember(request, env);

  const allNotifications = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS
  );

  const notifications = allNotifications
    .filter(item =>
      item.uid === auth.uid ||
      item.targetUid === auth.uid ||
      item.audience === "all"
    )
    .sort(sortNewest);

  return successResponse({
    notifications,
    total: notifications.length,

    unread: notifications.filter(
      item => item.read !== true
    ).length
  });
}

/* =========================================================
13. MARK NOTIFICATION AS READ
========================================================= */
async function markNotificationAsRead(
  request,
  env,
  notificationId
) {
  const auth = await authenticateMember(request, env);

  if (!notificationId) {
    throw new APIError(
      "Notification ID is required.",
      400
    );
  }

  const notificationDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId
  );
  const notification = notificationDocument?.data || null;

  if (!notification) {
    throw new APIError(
      "Notification not found.",
      404
    );
  }

  const belongsToMember =
    notification.uid === auth.uid ||
    notification.targetUid === auth.uid ||
    notification.audience === "all";

  if (!belongsToMember) {
    throw new APIError(
      "You cannot access this notification.",
      403
    );
  }

  if (!notificationDocument.updateTime) {
    throw new APIError("Unable to verify the latest notification. Refresh and try again.", 409);
  }

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId,
    {
      read: true,
      readAt: new Date().toISOString()
    },
    notificationDocument.updateTime
  );

  return successResponse({
    message: "Notification marked as read."
  });
}/* =========================================================
PART 5 — ADMIN DASHBOARD AND USER MANAGEMENT
========================================================= */

/* =========================================================
1. CREATE ADMIN ACTIVITY LOG
========================================================= */
async function createAdminLog(
  env,
  adminUid,
  action,
  targetUid = null,
  details = {}
) {
  const logId = crypto.randomUUID();
  const now = new Date().toISOString();

  const log = {
    adminUid,
    action,
    targetUid,
    details,
    createdAt: now
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.ADMIN_LOGS,
    logId,
    log
  );

  return logId;
}

/* =========================================================
SUPPORT TICKET WORKFLOW
========================================================= */
async function getMemberSupportTickets(request, env) {
  const auth = await authenticateMember(request, env);
  const all = await firestoreGetAll(env, CONFIG.COLLECTIONS.SUPPORT_TICKETS);
  const tickets = all.filter(x => x.uid === auth.uid).sort(sortNewest);
  return successResponse({ tickets, total: tickets.length });
}

async function createMemberSupportTicket(request, env) {
  const auth = await authenticateMember(request, env);
  const body = await readJSON(request);
  const subject = requireString(body.subject, "subject", 120);
  const message = requireString(body.message, "message", 3000);
  const category = safeString(body.category || "general", 40);
  if (message.length < 10) throw new APIError(400, "Please provide at least 10 characters describing the issue.");
  const id = generateId();
  const now = nowISO();
  const ticket = {
    uid: auth.uid,
    email: auth.email,
    subject,
    category,
    message,
    status: "open",
    priority: "normal",
    messages: [{ sender: "member", uid: auth.uid, message, createdAt: now }],
    createdAt: now,
    updatedAt: now
  };
  await firestoreCreate(env, CONFIG.COLLECTIONS.SUPPORT_TICKETS, id, ticket);
  return successResponse({ message: "Support request created.", ticket: { id, ...ticket } }, 201);
}

async function replyMemberSupportTicket(request, env, ticketId) {
  const auth = await authenticateMember(request, env);
  const existing = await firestoreGet(env, CONFIG.COLLECTIONS.SUPPORT_TICKETS, ticketId);
  if (!existing || existing.data.uid !== auth.uid) throw new APIError(404, "Support ticket not found.");
  const body = await readJSON(request);
  const message = requireString(body.message, "message", 3000);
  if (message.length < 2) throw new APIError(400, "Reply is too short.");
  if (["resolved", "closed"].includes(String(existing.data.status || "").toLowerCase())) throw new APIError(409, "This ticket is closed. Create a new request for further help.");
  const messages = Array.isArray(existing.data.messages) ? existing.data.messages.slice(-49) : [];
  messages.push({ sender: "member", uid: auth.uid, message, createdAt: nowISO() });
  await firestoreUpdate(env, CONFIG.COLLECTIONS.SUPPORT_TICKETS, ticketId, { messages, status: "open", updatedAt: nowISO() }, existing.updateTime);
  return successResponse({ message: "Reply sent." });
}

async function getAdminSupportTickets(request, env) {
  await authenticateAdmin(request, env);
  const tickets = await firestoreGetAll(env, CONFIG.COLLECTIONS.SUPPORT_TICKETS);
  tickets.sort(sortNewest);
  return successResponse({ tickets, total: tickets.length, open: tickets.filter(x => x.status === "open").length });
}

async function updateAdminSupportTicket(request, env, ticketId) {
  const admin = await authenticateAdmin(request, env);
  const existing = await firestoreGet(env, CONFIG.COLLECTIONS.SUPPORT_TICKETS, ticketId);
  if (!existing) throw new APIError(404, "Support ticket not found.");
  const body = await readJSON(request);
  const patch = {};
  const allowedStatuses = ["open", "in_progress", "waiting_member", "resolved", "closed"];
  const allowedPriorities = ["low", "normal", "high", "urgent"];
  if (body.status !== undefined) {
    const status = safeString(body.status, 30).toLowerCase();
    if (!allowedStatuses.includes(status)) throw new APIError(400, "Invalid ticket status.");
    patch.status = status;
  }
  if (body.priority !== undefined) {
    const priority = safeString(body.priority, 20).toLowerCase();
    if (!allowedPriorities.includes(priority)) throw new APIError(400, "Invalid ticket priority.");
    patch.priority = priority;
  }
  if (body.reply !== undefined) {
    const reply = requireString(body.reply, "reply", 3000);
    if (reply.length < 2) throw new APIError(400, "Reply is too short.");
    const messages = Array.isArray(existing.data.messages) ? existing.data.messages.slice(-49) : [];
    messages.push({ sender: "admin", uid: admin.uid, email: admin.email, message: reply, createdAt: nowISO() });
    patch.messages = messages;
  }
  if (!Object.keys(patch).length) throw new APIError(400, "No supported ticket changes supplied.");
  patch.updatedAt = nowISO();
  await firestoreUpdate(env, CONFIG.COLLECTIONS.SUPPORT_TICKETS, ticketId, patch, existing.updateTime);
  await createAdminLog(env, admin.uid, "support_ticket_updated", ticketId, { status: patch.status || existing.data.status, priority: patch.priority || existing.data.priority });
  return successResponse({ message: "Support ticket updated.", ticket: { id: ticketId, ...existing.data, ...patch } });
}

/* =========================================================
2. GET ADMIN DASHBOARD STATISTICS
========================================================= */
async function getAdminDashboard(request, env) {
  const admin = await authenticateAdmin(request, env);
  const role = admin.role;
  const jobsByRole = {
    owner: ["users", "registrationPayments", "withdrawals", "referrals", "commissions", "transactions", "notifications", "tasks", "taskSubmissions", "supportTickets"],
    general_manager: ["users", "registrationPayments", "withdrawals", "referrals", "commissions"],
    finance: ["registrationPayments", "withdrawals", "transactions"],
    operations: ["users", "referrals", "tasks", "taskSubmissions"],
    support: ["supportTickets", "notifications"],
    technical: [],
    human_resources: [],
    marketing: ["users", "referrals", "commissions"],
    audit: []
  };
  const collectionMap = {
    users: CONFIG.COLLECTIONS.USERS,
    registrationPayments: CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
    withdrawals: CONFIG.COLLECTIONS.WITHDRAWALS,
    referrals: CONFIG.COLLECTIONS.REFERRALS,
    commissions: CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS,
    transactions: CONFIG.COLLECTIONS.TRANSACTIONS,
    notifications: CONFIG.COLLECTIONS.NOTIFICATIONS,
    tasks: CONFIG.COLLECTIONS.TASKS,
    taskSubmissions: CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    supportTickets: CONFIG.COLLECTIONS.SUPPORT_TICKETS
  };
  const allowed = jobsByRole[role] || [];
  const settled = await Promise.all(allowed.map(async key => {
    try { return [key, await firestoreGetAll(env, collectionMap[key]), null]; }
    catch (error) { return [key, [], error?.message || "Firestore read failed"]; }
  }));
  const data = Object.fromEntries(settled.map(([key, rows]) => [key, rows]));
  const dataWarnings = settled.filter(x => x[2]).map(x => `${x[0]}: ${x[2]}`);
  const stats = {};
  const count = key => (data[key] || []).length;
  if (data.users) {
    stats.totalUsers = count("users");
    stats.activeUsers = data.users.filter(x => x.status === "active").length;
    stats.pendingUsers = data.users.filter(x => x.status === "pending" || x.registrationStatus === "pending").length;
    stats.suspendedUsers = data.users.filter(x => ["suspended", "blocked", "banned"].includes(x.status)).length;
  }
  if (data.registrationPayments) {
    stats.totalRegistrationPayments = count("registrationPayments");
    stats.pendingRegistrationPayments = data.registrationPayments.filter(x => x.status === "pending").length;
    stats.approvedRegistrationPayments = data.registrationPayments.filter(x => x.status === "approved").length;
    stats.totalRegistrationRevenue = data.registrationPayments.filter(x => x.status === "approved").reduce((n,x)=>n+Number(x.amount||0),0);
  }
  if (data.withdrawals) {
    stats.pendingWithdrawals = data.withdrawals.filter(x=>x.status==="pending").length;
    stats.paidWithdrawals = data.withdrawals.filter(x=>x.status==="paid").length;
    stats.totalPaidWithdrawals = data.withdrawals.filter(x=>x.status==="paid").reduce((n,x)=>n+Number(x.amount||0),0);
  }
  if (data.referrals) stats.totalReferrals = count("referrals");
  if (data.commissions) stats.totalCommissions = count("commissions");
  if (data.transactions) stats.totalTransactions = count("transactions");
  if (data.notifications) stats.totalNotifications = count("notifications");
  if (data.tasks) stats.totalTasks = count("tasks");
  if (data.taskSubmissions) stats.totalTaskSubmissions = count("taskSubmissions");
  if (data.supportTickets) {
    stats.totalSupportTickets = count("supportTickets");
    stats.openSupportTickets = data.supportTickets.filter(x=>["open","new","pending"].includes(String(x.status||"").toLowerCase())).length;
  }
  // Only the owner may see recent member and transaction records. Staff receive aggregate-only summaries.
  const ownerRecords = role === "owner" ? {
    recentUsers: (data.users || []).slice().sort(sortNewest).slice(0, 10),
    recentTransactions: (data.transactions || []).slice().sort(sortNewest).slice(0, 10)
  } : {};
  return successResponse({ admin: { uid: admin.uid, role }, statistics: stats, readOnly: role !== "owner", dataWarnings, ...ownerRecords });
}

/* =========================================================
3. GET ALL USERS
========================================================= */
async function getAdminUsers(request, env) {
  await authenticateAdmin(request, env);

  const users = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.USERS
  );

  users.sort(sortNewest);

  return successResponse({
    users,
    total: users.length
  });
}

/* =========================================================
4. GET USER DETAILS
========================================================= */
async function getAdminUserDetails(
  request,
  env,
  targetUid
) {
  const admin = await authenticateAdmin(request, env);

  if (!targetUid) {
    throw new APIError(
      "User ID is required.",
      400
    );
  }

  const [
    user,
    referrals,
    commissions,
    transactions,
    registrationPayments,
    withdrawals
  ] = await Promise.all([
    firestoreGet(env, CONFIG.COLLECTIONS.USERS, targetUid),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REFERRALS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.TRANSACTIONS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.WITHDRAWALS)
  ]);

  if (!user) {
    throw new APIError(
      "User not found.",
      404
    );
  }

  const userData = user.data || {};

  return successResponse({
    user: {
      ...userData,
      uid: targetUid
    },

    referrals: referrals.filter(
      item =>
        item.sponsorUid === targetUid ||
        item.referredUid === targetUid
    ),

    commissions: commissions.filter(
      item =>
        item.referrerUid === targetUid ||
        item.sponsorUid === targetUid ||
        item.referredUid === targetUid
    ),

    transactions: transactions
      .filter(item => item.uid === targetUid)
      .sort(sortNewest),

    registrationPayments: registrationPayments
      .filter(item => item.uid === targetUid)
      .sort(sortNewest),


    withdrawals: withdrawals
      .filter(item => item.uid === targetUid)
      .sort(sortNewest),

    requestedBy: admin.email
  });
}

/* =========================================================
5. UPDATE USER ACCOUNT STATUS
========================================================= */
async function updateUserStatus(
  request,
  env,
  targetUid
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!targetUid) {
    throw new APIError(
      "User ID is required.",
      400
    );
  }

  if (targetUid === admin.uid) {
    throw new APIError(
      "You cannot change your own administrator account status.",
      403
    );
  }

  const allowedStatuses = [
    "active",
    "suspended",
    "blocked",
    "banned"
  ];

  const status = String(body.status || "")
    .trim()
    .toLowerCase();

  if (!allowedStatuses.includes(status)) {
    throw new APIError(
      "Invalid account status.",
      400
    );
  }

  const userDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    targetUid
  );
  const user = userDocument?.data || null;

  if (!user) {
    throw new APIError(
      "User not found.",
      404
    );
  }

  if (
    status === "active" &&
    (
      user.paymentStatus !== "approved" ||
      user.registrationStatus !== "approved"
    )
  ) {
    throw new APIError(
      "The user must have an approved registration payment before activation.",
      400
    );
  }

  if (!userDocument.updateTime) {
    throw new APIError("Unable to verify the latest user record. Refresh and try again.", 409);
  }

  const now = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.USERS,
    targetUid,
    {
      status,
      accountStatus: status,
      updatedAt: now
    },
    userDocument.updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    "USER_STATUS_UPDATED",
    targetUid,
    {
      previousStatus: user.status || "unknown",
      newStatus: status
    }
  );

  return successResponse({
    message: "User account status updated.",
    uid: targetUid,
    status
  });
}

/* =========================================================
6. UPDATE USER PROFILE INFORMATION
========================================================= */
async function updateAdminUser(
  request,
  env,
  targetUid
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!targetUid) {
    throw new APIError(
      "User ID is required.",
      400
    );
  }

  const userDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    targetUid
  );
  const user = userDocument?.data || null;

  if (!user) {
    throw new APIError(
      "User not found.",
      404
    );
  }

  const updates = {};

  if (
    body.fullName !== undefined ||
    body.name !== undefined
  ) {
    const fullName = String(
      body.fullName || body.name || ""
    ).trim();

    if (
      fullName.length < 2 ||
      fullName.length > 100
    ) {
      throw new APIError(
        "Invalid user name.",
        400
      );
    }

    updates.fullName = fullName;
    updates.name = fullName;
  }

  if (body.phone !== undefined) {
    const phone = String(body.phone || "")
      .trim()
      .replace(/\s+/g, "");

    if (
      phone.length < 7 ||
      phone.length > 20
    ) {
      throw new APIError(
        "Invalid phone number.",
        400
      );
    }

    updates.phone = phone;
  }

  if (body.role !== undefined) {
    const role = String(body.role)
      .trim()
      .toLowerCase();

    if (role !== "member") {
      throw new APIError(
        "Administrator roles cannot be assigned through this endpoint.",
        403
      );
    }

    updates.role = "member";
  }

  if (Object.keys(updates).length === 0) {
    throw new APIError(
      "No supported user fields were provided.",
      400
    );
  }

  if (!userDocument.updateTime) {
    throw new APIError("Unable to verify the latest user record. Refresh and try again.", 409);
  }

  updates.updatedAt = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.USERS,
    targetUid,
    updates,
    userDocument.updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    "USER_PROFILE_UPDATED",
    targetUid,
    {
      fields: Object.keys(updates)
    }
  );

  return successResponse({
    message: "User information updated.",
    uid: targetUid,
    updatedFields: Object.keys(updates)
  });
}

/* =========================================================
7. GET ADMIN ACTIVITY LOGS
========================================================= */
async function getAdminActivityLogs(request, env) {
  await authenticateAdmin(request, env);

  const logs = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.ADMIN_LOGS
  );

  logs.sort(sortNewest);

  return successResponse({
    logs: logs.slice(0, 500),
    total: logs.length
  });
}

/* =========================================================
8. GET ALL REFERRALS
========================================================= */
async function getAdminReferrals(request, env) {
  await authenticateAdmin(request, env);

  const [
    referrals,
    commissions
  ] = await Promise.all([
    firestoreGetAll(env, CONFIG.COLLECTIONS.REFERRALS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS)
  ]);

  referrals.sort(sortNewest);
  commissions.sort(sortNewest);

  return successResponse({
    referrals,
    commissions,

    totals: {
      referrals: referrals.length,
      commissions: commissions.length,

      approvedCommissions: commissions.filter(
        item =>
          item.status === "approved" ||
          item.status === "paid"
      ).length,

      pendingCommissions: commissions.filter(
        item => item.status === "pending"
      ).length
    }
  });
}

/* =========================================================
9. GET ADMIN TRANSACTIONS
========================================================= */
async function getAdminTransactions(request, env) {
  await authenticateAdmin(request, env);

  const transactions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TRANSACTIONS
  );

  transactions.sort(sortNewest);

  return successResponse({
    transactions,
    total: transactions.length
  });
}

/* =========================================================
10. GET ADMIN NOTIFICATIONS
========================================================= */
async function getAdminNotifications(request, env) {
  await authenticateAdmin(request, env);

  const notifications = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS
  );

  notifications.sort(sortNewest);

  return successResponse({
    notifications,
    total: notifications.length
  });
}

/* =========================================================
END OF PART 5
========================================================= *//* =========================================================
PART 6 — REGISTRATION APPROVAL, DEPOSITS
AND REFERRAL COMMISSIONS
========================================================= */

/* =========================================================
1. AWARD ONE REFERRAL COMMISSION
========================================================= */
async function awardReferralCommission(
  env,
  referredUid,
  recipientUid,
  level,
  amount
) {
  if (!recipientUid || amount <= 0) {
    return false;
  }

  const commissionId =
    `${referredUid}_L${level}_${recipientUid}`;

  const existingCommission = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS,
    commissionId
  );

  if (existingCommission) {
    return false;
  }

  const recipientDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    recipientUid
  );

  if (!recipientDocument) {
    return false;
  }

  const recipient = recipientDocument.data;
  if (!recipient || recipient.status !== "active") {
    return false;
  }

  const recipientUpdateTime = recipientDocument.updateTime;

  if (!recipientUpdateTime) {
    throw new APIError(
      "Unable to verify referral account version.",
      409
    );
  }

  const now = new Date().toISOString();
  const currentBalance = getCashBalance(recipient);
  const newBalance = currentBalance + amount;

  const commission = {
    uid: recipientUid,
    referrerUid: recipientUid,
    sponsorUid: recipientUid,
    referredUid,
    level,
    amount,
    currency: "FC",
    status: "approved",
    createdAt: now,
    updatedAt: now
  };

  const transactionId = `referral_${commissionId}`;

  const transaction = {
    uid: recipientUid,
    type: "referral_commission",
    direction: "credit",
    amount,
    currency: "FC",
    status: "completed",
    description: `Level ${level} referral commission`,
    referenceId: commissionId,
    createdAt: now
  };

  const writes = [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          recipientUid
        ),
        fields: encodeFirestoreFields({
          cashBalance: newBalance,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: ["cashBalance", "updatedAt"]
      },
      currentDocument: {
        updateTime: recipientUpdateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS,
          commissionId
        ),
        fields: encodeFirestoreFields(commission)
      },
      currentDocument: {
        exists: false
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ];

  await firestoreCommit(env, writes);
  return true;
}

/* =========================================================
2. PROCESS REFERRAL COMMISSIONS
========================================================= */
async function processReferralCommissions(
  env,
  activatedUser
) {
  const referredUid = activatedUser.uid;
  const levels = CONFIG.REFERRAL_COMMISSIONS;

  let currentSponsorUid =
    activatedUser.sponsorUid || null;

  for (let level = 1; level <= 3; level++) {
    if (!currentSponsorUid) {
      break;
    }

    const sponsorDocument = await firestoreGet(
      env,
      CONFIG.COLLECTIONS.USERS,
      currentSponsorUid
    );

    if (!sponsorDocument) {
      break;
    }

    const sponsor = sponsorDocument.data || {};
    const amount = Number(levels[level] || 0);

    if (amount > 0 && sponsor.status === "active") {
      await awardReferralCommission(
        env,
        referredUid,
        currentSponsorUid,
        level,
        amount
      );
    }

    currentSponsorUid = sponsor.sponsorUid || null;
  }

  const referralId =
    `${activatedUser.sponsorUid}_${referredUid}`;

  if (activatedUser.sponsorUid) {
    const referralDocument = await firestoreGet(
      env,
      CONFIG.COLLECTIONS.REFERRALS,
      referralId
    );

    if (referralDocument) {
      await firestoreUpdateIfUnchanged(
        env,
        CONFIG.COLLECTIONS.REFERRALS,
        referralId,
        {
          status: "active",
          commissionStatus: "processed",
          activatedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        referralDocument.updateTime
      );
    }
  }
}

/* =========================================================
3. APPROVE REGISTRATION PAYMENT
========================================================= */
async function approveRegistrationPayment(
  request,
  env,
  paymentId
) {
  const admin = await authenticateAdmin(request, env);

  if (!paymentId) {
    throw new APIError(400, "Registration payment ID is required.");
  }

  // firestoreGet returns { data, updateTime }, not the document fields directly.
  const paymentDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
    paymentId
  );

  if (!paymentDocument) {
    throw new APIError(404, "Registration payment not found.");
  }

  const payment = paymentDocument.data || {};

  if (String(payment.status || "").toLowerCase() === "approved") {
    throw new APIError(409, "This registration payment has already been approved.");
  }

  if (String(payment.status || "").toLowerCase() !== "pending") {
    throw new APIError(400, "Only pending registration payments can be approved.");
  }

  const uid = payment.uid || payment.userId;
  if (!uid) {
    throw new APIError(400, "The payment does not contain a valid user ID.");
  }

  const userDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!userDocument) {
    throw new APIError(404, "The associated user account was not found.");
  }

  const user = userDocument.data || {};
  const amount = Number(payment.amount || 0);
  if (amount !== CONFIG.REGISTRATION_FEE) {
    throw new APIError(400, "The registration payment amount is incorrect.");
  }

  if (!paymentDocument.updateTime || !userDocument.updateTime) {
    throw new APIError(409, "Unable to verify the latest payment or user record. Refresh and try again.");
  }

  const now = new Date().toISOString();
  const approvedPayment = {
    status: "approved",
    approvedBy: admin.uid,
    approvedAt: now,
    updatedAt: now
  };
  const activatedUser = {
    paymentStatus: "approved",
    registrationStatus: "approved",
    status: "active",
    accountStatus: "active",
    activatedAt: now,
    updatedAt: now
  };

  // Atomic commit: payment approval and member activation succeed together.
  await firestoreCommit(env, [
    {
      update: {
        name: firestoreDocumentName(CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS, paymentId),
        fields: encodeFirestoreFields(approvedPayment)
      },
      updateMask: { fieldPaths: ["status", "approvedBy", "approvedAt", "updatedAt"] },
      currentDocument: { updateTime: paymentDocument.updateTime }
    },
    {
      update: {
        name: firestoreDocumentName(CONFIG.COLLECTIONS.USERS, uid),
        fields: encodeFirestoreFields(activatedUser)
      },
      updateMask: { fieldPaths: ["paymentStatus", "registrationStatus", "status", "accountStatus", "activatedAt", "updatedAt"] },
      currentDocument: { updateTime: userDocument.updateTime }
    }
  ]);

  const updatedUser = { ...user, ...activatedUser, uid };

  // The approval is already committed. Report secondary processing failures
  // in Worker logs without falsely telling the admin that approval failed.
  try {
    await createAdminLog(env, admin.uid, "REGISTRATION_PAYMENT_APPROVED", uid, { paymentId, amount });
  } catch (error) {
    console.error("Registration approval audit-log write failed:", error?.message || error);
  }

  try {
    await processReferralCommissions(env, updatedUser);
  } catch (error) {
    console.error("Registration approval referral processing failed:", error?.message || error);
  }

  return successResponse({
    message: "Registration payment approved. User activated.",
    paymentId,
    uid,
    amount,
    paymentStatus: "approved",
    registrationStatus: "approved",
    accountStatus: "active"
  });
}

/* =========================================================
4. REJECT REGISTRATION PAYMENT
========================================================= */
async function rejectRegistrationPayment(
  request,
  env,
  paymentId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!paymentId) {
    throw new APIError(400, "Registration payment ID is required.");
  }

  const paymentDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
    paymentId
  );

  if (!paymentDocument) {
    throw new APIError(404, "Registration payment not found.");
  }

  const payment = paymentDocument.data || {};
  if (String(payment.status || "").toLowerCase() !== "pending") {
    throw new APIError(400, "Only pending registration payments can be rejected.");
  }

  if (!paymentDocument.updateTime) {
    throw new APIError(409, "Unable to verify the latest payment record. Refresh and try again.");
  }

  const reason = String(body.reason || "Payment not approved by administrator.").trim();
  const now = new Date().toISOString();
  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
    paymentId,
    {
      status: "rejected",
      rejectionReason: reason,
      rejectedBy: admin.uid,
      rejectedAt: now,
      updatedAt: now
    },
    paymentDocument.updateTime
  );

  const uid = payment.uid || payment.userId;
  if (uid) {
    const userDocument = await firestoreGet(env, CONFIG.COLLECTIONS.USERS, uid);
    const user = userDocument?.data || null;
    if (userDocument && user && user.paymentStatus !== "approved") {
      await firestoreUpdateIfUnchanged(
        env,
        CONFIG.COLLECTIONS.USERS,
        uid,
        {
          paymentStatus: "rejected",
          registrationStatus: "pending",
          status: "pending",
          accountStatus: "pending",
          updatedAt: now
        },
        userDocument.updateTime
      );
    }
  }

  try {
    await createAdminLog(env, admin.uid, "REGISTRATION_PAYMENT_REJECTED", uid || null, { paymentId, reason });
  } catch (error) {
    console.error("Registration rejection audit-log write failed:", error?.message || error);
  }

  return successResponse({
    message: "Registration payment rejected.",
    paymentId,
    status: "rejected",
    reason
  });
}

/* =========================================================
5. GET ALL REGISTRATION PAYMENTS
========================================================= */
async function getAdminRegistrationPayments(
  request,
  env
) {
  await authenticateAdmin(request, env);

  const payments = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS
  );

  payments.sort(sortNewest);

  return successResponse({
    payments,
    total: payments.length,
    pending: payments.filter(
      item => item.status === "pending"
    ).length,
    approved: payments.filter(
      item => item.status === "approved"
    ).length,
    rejected: payments.filter(
      item => item.status === "rejected"
    ).length
  });
}

/* =========================================================
6. APPROVE DEPOSIT
========================================================= */
async function approveDeposit(
  request,
  env,
  depositId
) {
  const admin = await authenticateAdmin(request, env);

  if (!depositId) {
    throw new APIError(
      "Deposit ID is required.",
      400
    );
  }

  const depositDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.DEPOSITS,
    depositId
  );
  const deposit = depositDocument?.data || null;

  if (!deposit) {
    throw new APIError(
      "Deposit request not found.",
      404
    );
  }

  if (deposit.status !== "pending") {
    throw new APIError(
      "Only pending deposits can be approved.",
      400
    );
  }

  const uid = deposit.uid || deposit.userId;
  const amount = assertPositiveAmount(deposit.amount);

  const userDocument = await firestoreGet(
    env, CONFIG.COLLECTIONS.USERS, uid
  );
  const user = userDocument?.data || userDocument || null;

  if (!user || typeof user !== "object") {
    throw new APIError(
      "Deposit owner account not found.",
      404
    );
  }

  assertMemberCanTransact(user);

  if (!depositDocument.updateTime || !userDocument?.updateTime) {
    throw new APIError("Unable to verify the latest deposit or member record. Refresh and try again.", 409);
  }

  const transactionId = `deposit_${depositId}`;
  const now = new Date().toISOString();
  const newBalance = getCashBalance(user) + amount;

  const transaction = {
    uid,
    type: "deposit",
    direction: "credit",
    amount,
    currency: "FC",
    status: "completed",
    description: "Approved deposit",
    referenceId: depositId,
    createdAt: now
  };

  const writes = [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields({
          cashBalance: newBalance,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: ["cashBalance", "updatedAt"]
      },
      currentDocument: {
        updateTime: userDocument.updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.DEPOSITS,
          depositId
        ),
        fields: encodeFirestoreFields({
          status: "approved",
          approvedBy: admin.uid,
          approvedAt: now,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: [
          "status",
          "approvedBy",
          "approvedAt",
          "updatedAt"
        ]
      },
      currentDocument: {
        updateTime: depositDocument.updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ];

  await firestoreCommit(env, writes);

  await createAdminLog(
    env,
    admin.uid,
    "DEPOSIT_APPROVED",
    uid,
    {
      depositId,
      amount
    }
  );

  return successResponse({
    message: "Deposit approved and wallet credited.",
    depositId,
    uid,
    amount,
    newBalance,
    status: "approved"
  });
}

/* =========================================================
7. REJECT DEPOSIT
========================================================= */
async function rejectDeposit(
  request,
  env,
  depositId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!depositId) {
    throw new APIError(
      "Deposit ID is required.",
      400
    );
  }

  const depositDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.DEPOSITS,
    depositId
  );
  const deposit = depositDocument?.data || null;

  if (!deposit) {
    throw new APIError(
      "Deposit request not found.",
      404
    );
  }

  if (deposit.status !== "pending") {
    throw new APIError(
      "Only pending deposits can be rejected.",
      400
    );
  }

  if (!depositDocument.updateTime) {
    throw new APIError("Unable to verify the latest deposit record. Refresh and try again.", 409);
  }

  const reason = String(
    body.reason || "Deposit not approved."
  ).trim();

  const now = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.DEPOSITS,
    depositId,
    {
      status: "rejected",
      rejectionReason: reason,
      rejectedBy: admin.uid,
      rejectedAt: now,
      updatedAt: now
    },
    depositDocument.updateTime
  );

  const uid = deposit.uid || deposit.userId;

  await createAdminLog(
    env,
    admin.uid,
    "DEPOSIT_REJECTED",
    uid || null,
    {
      depositId,
      reason
    }
  );

  return successResponse({
    message: "Deposit rejected.",
    depositId,
    status: "rejected",
    reason
  });
}

/* =========================================================
8. GET ALL DEPOSITS
========================================================= */
async function getAdminDeposits(request, env) {
  await authenticateAdmin(request, env);

  const deposits = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.DEPOSITS
  );

  deposits.sort(sortNewest);

  return successResponse({
    deposits,
    total: deposits.length,
    pending: deposits.filter(
      item => item.status === "pending"
    ).length,
    approved: deposits.filter(
      item => item.status === "approved"
    ).length,
    rejected: deposits.filter(
      item => item.status === "rejected"
    ).length
  });
}

/* =========================================================
END OF PART 6
PART 7 — WITHDRAWAL APPROVAL AND REJECTION
========================================================= *//* =========================================================
PART 7 — WITHDRAWAL MANAGEMENT
========================================================= */

/* =========================================================
1. GET ALL WITHDRAWALS
========================================================= */
async function getAdminWithdrawals(request, env) {
  await authenticateAdmin(request, env);

  const withdrawals = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS
  );

  withdrawals.sort(sortNewest);

  return successResponse({
    withdrawals,
    total: withdrawals.length,
    pending: withdrawals.filter(
      item => item.status === "pending"
    ).length,
    approved: withdrawals.filter(
      item => item.status === "approved"
    ).length,
    rejected: withdrawals.filter(
      item => item.status === "rejected"
    ).length,
    paid: withdrawals.filter(
      item => item.status === "paid"
    ).length
  });
}

/* =========================================================
2. APPROVE WITHDRAWAL
========================================================= */
async function approveWithdrawal(
  request,
  env,
  withdrawalId
) {
  const admin = await authenticateAdmin(request, env);

  if (!withdrawalId) {
    throw new APIError("Withdrawal ID is required.", 400);
  }

  const withdrawalDocument = await firestoreGet(
    env, CONFIG.COLLECTIONS.WITHDRAWALS, withdrawalId
  );
  // firestoreGet returns a wrapper ({ data, updateTime, ... }). Accept
  // both the wrapper and a decoded document defensively, matching the
  // registration-payment approval implementation.
  const withdrawal = withdrawalDocument?.data || withdrawalDocument || null;

  if (!withdrawal || typeof withdrawal !== "object") {
    throw new APIError("Withdrawal request not found.", 404);
  }

  const withdrawalStatus = String(
    withdrawal.status ?? withdrawal.withdrawalStatus ?? ""
  ).trim().toLowerCase();
  if (withdrawalStatus !== "pending") {
    throw new APIError("Only pending withdrawals can be approved.", 400);
  }
  const withdrawalUpdateTime = withdrawalDocument?.updateTime || withdrawalDocument?._updateTime;
  if (!withdrawalUpdateTime) {
    throw new APIError("Withdrawal record is missing its Firestore update time. Refresh and try again.", 409);
  }

  const now = new Date().toISOString();
  await firestoreUpdateIfUnchanged(
    env, CONFIG.COLLECTIONS.WITHDRAWALS, withdrawalId,
    { status: "approved", approvedBy: admin.uid, approvedAt: now, updatedAt: now },
    withdrawalUpdateTime
  );

  try {
    await createAdminLog(env, admin.uid, "WITHDRAWAL_APPROVED", withdrawal.uid || withdrawal.userId || withdrawal.memberUid || null, {
      withdrawalId, amount: Number(withdrawal.amount ?? withdrawal.amountFc ?? withdrawal.requestedAmount ?? 0)
    });
  } catch (logError) {
    console.error("Withdrawal approval audit-log write failed:", logError);
  }

  return successResponse({
    message: "Withdrawal approved. Payment must be processed manually.",
    withdrawalId, status: "approved",
    amount: Number(withdrawal.amount ?? withdrawal.amountFc ?? withdrawal.requestedAmount ?? 0)
  });
}

/* =========================================================
3. REJECT WITHDRAWAL
========================================================= */
async function rejectWithdrawal(
  request,
  env,
  withdrawalId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!withdrawalId) {
    throw new APIError(
      "Withdrawal ID is required.",
      400
    );
  }

  const withdrawalDocument = await firestoreGet(
    env, CONFIG.COLLECTIONS.WITHDRAWALS, withdrawalId
  );
  const withdrawal = withdrawalDocument?.data || withdrawalDocument || null;

  if (!withdrawal || typeof withdrawal !== "object") {
    throw new APIError("Withdrawal request not found.", 404);
  }

  const withdrawalStatus = String(
    withdrawal.status ?? withdrawal.withdrawalStatus ?? ""
  ).trim().toLowerCase();
  if (
    withdrawalStatus !== "pending" &&
    withdrawalStatus !== "approved"
  ) {
    throw new APIError(
      "This withdrawal cannot be rejected.",
      400
    );
  }

  const uid = withdrawal.uid || withdrawal.userId || withdrawal.memberUid;

  const userDocument = await firestoreGet(
    env, CONFIG.COLLECTIONS.USERS, uid
  );
  const user = userDocument?.data || userDocument || null;

  if (!user || typeof user !== "object") {
    throw new APIError(
      "Withdrawal owner account not found.",
      404
    );
  }

  const amount = assertPositiveAmount(
    withdrawal.amount ?? withdrawal.amountFc ?? withdrawal.requestedAmount
  );

  const reason = String(
    body.reason || "Withdrawal request rejected."
  ).trim();

  const withdrawalUpdateTime = withdrawalDocument?.updateTime || withdrawalDocument?._updateTime;
  const userUpdateTime = userDocument?.updateTime || userDocument?._updateTime;
  if (!withdrawalUpdateTime || !userUpdateTime) {
    throw new APIError("Unable to verify the latest withdrawal or member record. Refresh and try again.", 409);
  }

  const now = new Date().toISOString();
  const newBalance = getCashBalance(user) + amount;

  const transactionId =
    `withdrawal_refund_${withdrawalId}`;

  const transaction = {
    uid,
    type: "withdrawal_refund",
    direction: "credit",
    amount,
    currency: "FC",
    status: "completed",
    description: "Withdrawal refund",
    referenceId: withdrawalId,
    createdAt: now
  };

  const writes = [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields({
          cashBalance: newBalance,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: ["cashBalance", "updatedAt"]
      },
      currentDocument: {
        updateTime: userUpdateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.WITHDRAWALS,
          withdrawalId
        ),
        fields: encodeFirestoreFields({
          status: "rejected",
          rejectionReason: reason,
          rejectedBy: admin.uid,
          rejectedAt: now,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: [
          "status",
          "rejectionReason",
          "rejectedBy",
          "rejectedAt",
          "updatedAt"
        ]
      },
      currentDocument: {
        updateTime: withdrawalUpdateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ];

  // Keep the original withdrawal-request entry consistent with the refund.
  // Older records may not have a matching transaction, so this is optional.
  const memberTransactions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TRANSACTIONS
  );
  const originalRequestTransaction = memberTransactions.find(item =>
    item.referenceId === withdrawalId && item.type === "withdrawal_request"
  );
  if (originalRequestTransaction?._updateTime && originalRequestTransaction.id) {
    writes.push({
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          originalRequestTransaction.id
        ),
        fields: encodeFirestoreFields({
          status: "refunded",
          description: "Withdrawal request rejected and refunded",
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: ["status", "description", "updatedAt"]
      },
      currentDocument: {
        updateTime: originalRequestTransaction._updateTime
      }
    });
  }

  await firestoreCommit(env, writes);

  try {
    await createAdminLog(env, admin.uid, "WITHDRAWAL_REJECTED", uid, {
      withdrawalId, amount, reason
    });
  } catch (logError) {
    console.error("Withdrawal rejection audit-log write failed:", logError);
  }

  return successResponse({
    message: "Withdrawal rejected and funds refunded.",
    withdrawalId,
    status: "rejected",
    refundedAmount: amount,
    newBalance
  });
}

/* =========================================================
4. MARK WITHDRAWAL AS PAID
========================================================= */
async function markWithdrawalAsPaid(
  request,
  env,
  withdrawalId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!withdrawalId) {
    throw new APIError(
      "Withdrawal ID is required.",
      400
    );
  }

  const withdrawalDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId
  );
  const withdrawal = withdrawalDocument?.data || null;

  if (!withdrawal) {
    throw new APIError(
      "Withdrawal request not found.",
      404
    );
  }

  if (withdrawal.status !== "approved") {
    throw new APIError(
      "Only approved withdrawals can be marked as paid.",
      400
    );
  }

  const transferReference = String(
    body.transferReference || body.reference || ""
  ).trim();

  if (!transferReference) {
    throw new APIError(
      "Enter the transfer reference before marking this withdrawal as paid.",
      400
    );
  }

  if (!withdrawalDocument.updateTime) {
    throw new APIError("Unable to verify the latest withdrawal record. Refresh and try again.", 409);
  }

  const now = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId,
    {
      status: "paid",
      transferReference,
      paidBy: admin.uid,
      paidAt: now,
      updatedAt: now
    },
    withdrawalDocument.updateTime
  );

  try {
    await createAdminLog(
      env,
      admin.uid,
      "WITHDRAWAL_MARKED_PAID",
      withdrawal.uid || withdrawal.userId || null,
      {
        withdrawalId,
        amount: Number(withdrawal.amount || 0),
        transferReference
      }
    );
  } catch (logError) {
    console.error("Withdrawal paid audit-log write failed:", logError);
  }

  return successResponse({
    message: "Withdrawal marked as paid.",
    withdrawalId,
    status: "paid",
    transferReference,
    amount: Number(withdrawal.amount || 0)
  });
}

/* =========================================================
5. GET WITHDRAWAL DETAILS
========================================================= */
async function getAdminWithdrawalDetails(
  request,
  env,
  withdrawalId
) {
  await authenticateAdmin(request, env);

  if (!withdrawalId) {
    throw new APIError(
      "Withdrawal ID is required.",
      400
    );
  }

  const withdrawalDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId
  );
  const withdrawal = withdrawalDocument?.data || null;

  if (!withdrawal) {
    throw new APIError(
      "Withdrawal request not found.",
      404
    );
  }

  const uid = withdrawal.uid || withdrawal.userId;

  const userDocument = uid ? await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  ) : null;
  const user = userDocument?.data || null;

  return successResponse({
    withdrawal: { ...withdrawal, id: withdrawalId },
    user: user
      ? {
          uid,
          fullName: user.fullName || user.name || "",
          email: user.email || "",
          phone: user.phone || "",
          status: user.status || "unknown"
        }
      : null
  });
}

/* =========================================================
6. GET WITHDRAWAL SUMMARY
========================================================= */
async function getWithdrawalSummary(request, env) {
  await authenticateAdmin(request, env);

  const withdrawals = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS
  );

  const pending = withdrawals.filter(
    item => item.status === "pending"
  );

  const approved = withdrawals.filter(
    item => item.status === "approved"
  );

  const rejected = withdrawals.filter(
    item => item.status === "rejected"
  );

  const paid = withdrawals.filter(
    item => item.status === "paid"
  );

  const sumAmounts = items =>
    items.reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0
    );

  return successResponse({
    totalRequests: withdrawals.length,
    pending: {
      count: pending.length,
      amount: sumAmounts(pending)
    },
    approved: {
      count: approved.length,
      amount: sumAmounts(approved)
    },
    rejected: {
      count: rejected.length,
      amount: sumAmounts(rejected)
    },
    paid: {
      count: paid.length,
      amount: sumAmounts(paid)
    }
  });
}

/* =========================================================
END OF PART 7
PART 8 — TASKS, NOTIFICATIONS AND ADMIN TOOLS
========================================================= *//* =========================================================
PART 8 — TASKS, NOTIFICATIONS AND ADMIN TOOLS
========================================================= */

/* DAILY TASK AUTOMATION — Africa/Kinshasa (UTC+2) */
function kinshasaDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Kinshasa", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function dailyTaskDefinitions(dayKey) {
  // Partner tasks are fetched from Offerwall.me at request time. Never generate
  // internal quiz/survey placeholders that can be self-approved.
  return [];
}

async function generateDailyTasks(env, date = new Date()) {
  // v23.15.1: retired the old auto-generated internal quiz/survey task bank.
  // Real partner activities are served through the signed Offerwall.me wall.
  return { date: kinshasaDateKey(date), created: 0, total: 0, alreadyGenerated: true, retired: true };
}

/* 1. GET AVAILABLE MEMBER TASKS */
async function getMemberTasks(request, env) {
  const auth = await authenticateMember(request, env);
  const today = kinshasaDateKey();
  const history = await firestoreGetAll(env, "offerwallPostbacks");
  const todays = history.filter(p => p.subId === auth.uid && p.dateKey === today && p.status === "1");
  const reversed = new Set(history.filter(p => p.subId === auth.uid && p.status === "2").map(p => p.transId));
  const completed = todays.filter(p => !reversed.has(p.transId)).length;
  const remaining = Math.max(0, CONFIG.DAILY_TASK_LIMIT - completed);
  return successResponse({
    tasks: [], total: 0, campaigns: [], submissions: [],
    rewardPerTask: CONFIG.TASK_REWARD_POINTS,
    dailyProgress: { completed, used: completed, pending: 0, limit: CONFIG.DAILY_TASK_LIMIT, remaining },
    retired: true,
    message: "Les tâches internes ont été retirées. Les tâches partenaires réelles sont chargées depuis Offerwall.me."
  });
}

/* 2. SUBMIT A TASK FOR REVIEW */
async function submitMemberTask(request, env) {
  const auth = await authenticateMember(request, env);
  const body = await readJSON(request);

  assertMemberCanTransact(auth.profile);

  const taskId = String(body.taskId || body.campaignId || "").trim();

  if (!taskId) {
    throw new APIError("Task ID is required.", 400);
  }

  const taskDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASKS,
    taskId
  );
  const task = taskDocument?.data || null;

  if (!task || task.status !== "active" || task.enabled === false || (task.autoGenerated === true && task.taskDate !== kinshasaDateKey())) {
    throw new APIError("This task is not available today.", 404);
  }

  const allSubmissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS
  );

  const today = kinshasaDateKey();

  const todaysSubmissions = allSubmissions.filter(item =>
    item.uid === auth.uid &&
    (item.createdAt && kinshasaDateKey(new Date(item.createdAt)) === today) &&
    ["pending", "approved"].includes(item.status)
  );

  if (todaysSubmissions.length >= CONFIG.DAILY_TASK_LIMIT) {
    throw new APIError(
      "You have reached your daily task limit.",
      400
    );
  }

  const alreadySubmitted = todaysSubmissions.some(
    item => item.taskId === taskId
  );

  if (alreadySubmitted) {
    throw new APIError(
      "You have already submitted this task today.",
      409
    );
  }

  const proof = String(
    body.proof || body.proofUrl || body.description || ""
  ).trim();

  if (!proof || proof.length < 3) {
    throw new APIError(
      "Please provide proof of task completion.",
      400
    );
  }

  if (proof.length > 2000) {
    throw new APIError("Task proof is too long.", 400);
  }

  const submissionId = task.autoGenerated === true
    ? `daily_${taskId}_${auth.uid}`
    : crypto.randomUUID();
  const now = new Date().toISOString();
  const verification = task.verification || {};
  let automatic = false;
  let verificationNote = "Preuve transmise à l'équipe pour vérification.";
  if (verification.type === "quiz") {
    const answer = proof.trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 1);
    if (!answer || answer !== String(verification.answer || "").toUpperCase()) {
      throw new APIError("Réponse incorrecte. Vérifiez la question et réessayez.", 400);
    }
    automatic = true;
    verificationNote = verification.explanation || "Réponse correcte.";
  } else if (verification.type === "survey_choice") {
    const answer = proof.trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 1);
    const allowed = Array.isArray(verification.allowedAnswers) ? verification.allowedAnswers.map(x => String(x).toUpperCase()) : [];
    if (!allowed.includes(answer)) throw new APIError("Choisissez une option proposée (A, B ou C).", 400);
    automatic = true;
    verificationNote = verification.explanation || "Votre participation au sondage a été enregistrée.";
  } else if (verification.type === "survey_response") {
    const minimum = Math.max(10, Number(verification.minLength) || 20);
    if (proof.length < minimum) throw new APIError(`Votre réponse doit contenir au moins ${minimum} caractères.`, 400);
    automatic = true;
    verificationNote = "Réponse reçue et longueur minimale validée automatiquement.";
  }

  const submission = {
    uid: auth.uid,
    taskId,
    taskTitle: task.title || task.name || "Task",
    proof,
    rewardPoints: Number.isInteger(Number(task.rewardPoints)) ? Number(task.rewardPoints) : CONFIG.TASK_REWARD_POINTS,
    status: automatic ? "approved" : "pending",
    verification: automatic ? "automatic" : "manual_review",
    createdAt: now,
    updatedAt: now,
    ...(automatic ? { approvedAt: now, verificationNote, awardedPoints: Number(task.rewardPoints || CONFIG.TASK_REWARD_POINTS) } : {})
  };

  if (automatic) {
    const memberDocument = await firestoreGet(env, CONFIG.COLLECTIONS.USERS, auth.uid);
    const user = memberDocument?.data || null;
    if (!user) throw new APIError("Member account not found.", 404);
    assertMemberCanTransact(user);
    const pointsValue = Number(task.rewardPoints ?? CONFIG.TASK_REWARD_POINTS);
    const points = Number.isInteger(pointsValue) && pointsValue >= 0 && pointsValue <= 100000 ? pointsValue : CONFIG.TASK_REWARD_POINTS;
    const newBalance = getPointsBalance(user) + points;
    const transactionId = `task_reward_${submissionId}`;
    await firestoreCommit(env, [
      { update: { name: firestoreDocumentName(CONFIG.COLLECTIONS.USERS, auth.uid), fields: encodeFirestoreFields({ entertainmentPoints: newBalance, pointsBalance: newBalance, updatedAt: now }) }, updateMask: { fieldPaths: ["entertainmentPoints", "pointsBalance", "updatedAt"] }, currentDocument: { updateTime: memberDocument.updateTime } },
      { update: { name: firestoreDocumentName(CONFIG.COLLECTIONS.TASK_SUBMISSIONS, submissionId), fields: encodeFirestoreFields(submission) }, currentDocument: { exists: false } },
      { update: { name: firestoreDocumentName(CONFIG.COLLECTIONS.TRANSACTIONS, transactionId), fields: encodeFirestoreFields({ uid: auth.uid, type: "task_reward", direction: "credit", amount: points, currency: "POINTS", status: "completed", description: "Récompense de tâche vérifiée automatiquement", referenceId: submissionId, createdAt: now }) }, currentDocument: { exists: false } }
    ]);
    return successResponse({ message: "Réponse validée automatiquement. Points attribués.", submissionId, status: "approved", verification: "automatic", rewardPoints: points, verificationNote }, 201);
  }

  await firestoreSafeCreate(env, CONFIG.COLLECTIONS.TASK_SUBMISSIONS, submissionId, submission);
  return successResponse({ message: "Tâche envoyée. Une vérification par l'équipe est nécessaire.", submissionId, status: "pending", verification: "manual_review", rewardPoints: submission.rewardPoints }, 201);
}

/* 3. GET MEMBER TASK SUBMISSIONS */
async function getMemberTaskSubmissions(request, env) {
  const auth = await authenticateMember(request, env);

  const allSubmissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS
  );

  const submissions = allSubmissions
    .filter(item => item.uid === auth.uid)
    .sort(sortNewest);

  return successResponse({
    submissions,
    total: submissions.length,
    pending: submissions.filter(
      item => item.status === "pending"
    ).length,
    approved: submissions.filter(
      item => item.status === "approved"
    ).length,
    rejected: submissions.filter(
      item => item.status === "rejected"
    ).length
  });
}

/* 4. GET ALL ADMIN TASKS */
async function getAdminTasks(request, env) {
  await authenticateAdmin(request, env);

  const tasks = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASKS
  );

  tasks.sort(sortNewest);

  return successResponse({
    tasks,
    total: tasks.length
  });
}

/* 5. CREATE TASK */
async function createAdminTask(request, env) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  const title = String(body.title || body.name || "").trim();
  const description = String(body.description || "").trim();
  const category = String(body.category || "daily").trim();
  const linkUrl = String(body.linkUrl || body.url || "").trim();
  if (linkUrl) {
    let parsedLink;
    try { parsedLink = new URL(linkUrl); } catch { throw new APIError("Enter a valid task link.", 400); }
    if (parsedLink.protocol !== "https:") throw new APIError("Task links must use HTTPS.", 400);
  }

  if (!title || title.length < 3) {
    throw new APIError(
      "Task title must contain at least 3 characters.",
      400
    );
  }

  if (title.length > 120 || description.length > 2000) {
    throw new APIError(
      "Task information is too long.",
      400
    );
  }

  const allowedCategories = [
    "daily",
    "video",
    "social",
    "survey",
    "other"
  ];

  if (!allowedCategories.includes(category)) {
    throw new APIError("Invalid task category.", 400);
  }

  const taskId = crypto.randomUUID();
  const now = new Date().toISOString();

  const task = {
    title,
    name: title,
    description,
    category,
    ...(linkUrl ? { linkUrl } : {}),
    rewardPoints: Number.isInteger(Number(body.rewardPoints)) && Number(body.rewardPoints) >= 0 && Number(body.rewardPoints) <= 100000 ? Number(body.rewardPoints) : CONFIG.TASK_REWARD_POINTS,
    status: "active",
    enabled: true,
    createdBy: admin.uid,
    createdAt: now,
    updatedAt: now
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.TASKS,
    taskId,
    task
  );

  await createAdminLog(
    env,
    admin.uid,
    "TASK_CREATED",
    null,
    {
      taskId,
      title,
      category
    }
  );

  return successResponse({
    message: "Task created successfully.",
    taskId,
    task
  }, 201);
}

/* 6. UPDATE TASK */
async function updateAdminTask(request, env, taskId) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!taskId) {
    throw new APIError("Task ID is required.", 400);
  }

  const taskDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASKS,
    taskId
  );
  const task = taskDocument?.data || null;

  if (!task) {
    throw new APIError("Task not found.", 404);
  }

  const updates = {};

  if (body.linkUrl !== undefined || body.url !== undefined) {
    const linkUrl = String(body.linkUrl ?? body.url ?? "").trim();
    if (linkUrl) {
      let parsedLink;
      try { parsedLink = new URL(linkUrl); } catch { throw new APIError("Enter a valid task link.", 400); }
      if (parsedLink.protocol !== "https:") throw new APIError("Task links must use HTTPS.", 400);
    }
    updates.linkUrl = linkUrl;
  }

  if (body.title !== undefined) {
    const title = String(body.title).trim();

    if (title.length < 3 || title.length > 120) {
      throw new APIError("Invalid task title.", 400);
    }

    updates.title = title;
    updates.name = title;
  }

  if (body.description !== undefined) {
    const description = String(body.description).trim();

    if (description.length > 2000) {
      throw new APIError(
        "Task description is too long.",
        400
      );
    }

    updates.description = description;
  }

  if (body.category !== undefined) {
    const category = String(body.category).trim();

    if (![
      "daily",
      "video",
      "social",
      "survey",
      "other"
    ].includes(category)) {
      throw new APIError("Invalid task category.", 400);
    }

    updates.category = category;
  }

  if (body.rewardPoints !== undefined) {
    const rewardPoints = Number(body.rewardPoints);
    if (!Number.isInteger(rewardPoints) || rewardPoints < 0 || rewardPoints > 100000) throw new APIError("Reward points must be a whole number between 0 and 100000.", 400);
    updates.rewardPoints = rewardPoints;
  }

  if (body.status !== undefined) {
    const status = String(body.status).trim();

    if (!["active", "inactive", "disabled"].includes(status)) {
      throw new APIError("Invalid task status.", 400);
    }

    updates.status = status;
    updates.enabled = status === "active";
  }

  if (Object.keys(updates).length === 0) {
    throw new APIError(
      "No valid task updates were provided.",
      400
    );
  }

  updates.updatedAt = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.TASKS,
    taskId,
    updates,
    taskDocument.updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    "TASK_UPDATED",
    null,
    {
      taskId,
      fields: Object.keys(updates)
    }
  );

  return successResponse({
    message: "Task updated successfully.",
    taskId,
    updatedFields: Object.keys(updates)
  });
}

/* 7. GET ALL TASK SUBMISSIONS FOR ADMIN */
async function getAdminTaskSubmissions(request, env) {
  await authenticateAdmin(request, env);

  const submissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS
  );

  submissions.sort(sortNewest);

  const enrichedSubmissions = await Promise.all(submissions.map(async item => {
    const memberDocument = item.uid ? await firestoreGet(env, CONFIG.COLLECTIONS.USERS, item.uid).catch(() => null) : null;
    const member = memberDocument?.data || {};
    return { ...item, memberName: member.fullName || member.name || item.uid || "Member", memberEmail: member.email || "" };
  }));

  return successResponse({
    submissions: enrichedSubmissions,
    total: submissions.length,
    pending: submissions.filter(item => item.status === "pending").length,
    approved: submissions.filter(item => item.status === "approved").length,
    rejected: submissions.filter(item => item.status === "rejected").length
  });
}

/* 8. APPROVE TASK SUBMISSION */
async function approveTaskSubmission(
  request,
  env,
  submissionId
) {
  const admin = await authenticateAdmin(request, env);

  if (!submissionId) {
    throw new APIError("Submission ID is required.", 400);
  }

  const submissionDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    submissionId
  );
  const submission = submissionDocument?.data || null;

  if (!submission) {
    throw new APIError("Task submission not found.", 404);
  }

  if (submission.status !== "pending") {
    throw new APIError(
      "Only pending task submissions can be approved.",
      400
    );
  }

  const uid = submission.uid;

  const userDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );
  const user = userDocument?.data || null;

  if (!user) {
    throw new APIError("Member account not found.", 404);
  }

  assertMemberCanTransact(user);

  const taskDocument = submission.taskId ? await firestoreGet(env, CONFIG.COLLECTIONS.TASKS, submission.taskId) : null;
  const configuredPoints = Number(taskDocument?.data?.rewardPoints ?? submission.rewardPoints ?? CONFIG.TASK_REWARD_POINTS);
  const points = Number.isInteger(configuredPoints) && configuredPoints >= 0 && configuredPoints <= 100000 ? configuredPoints : CONFIG.TASK_REWARD_POINTS;
  const newBalance = getPointsBalance(user) + points;
  const now = new Date().toISOString();

  const transactionId = `task_reward_${submissionId}`;

  const transaction = {
    uid,
    type: "task_reward",
    direction: "credit",
    amount: points,
    currency: "POINTS",
    status: "completed",
    description: "Approved task reward",
    referenceId: submissionId,
    createdAt: now
  };

  const writes = [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields({
          entertainmentPoints: newBalance,
          pointsBalance: newBalance,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: [
          "entertainmentPoints",
          "pointsBalance",
          "updatedAt"
        ]
      },
      currentDocument: {
        updateTime: userDocument.updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
          submissionId
        ),
        fields: encodeFirestoreFields({
          status: "approved",
          approvedBy: admin.uid,
          approvedAt: now,
          awardedPoints: points,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: [
          "status",
          "approvedBy",
          "approvedAt",
          "awardedPoints",
          "updatedAt"
        ]
      },
      currentDocument: {
        updateTime: submissionDocument.updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ];

  await firestoreCommit(env, writes);

  await createAdminLog(
    env,
    admin.uid,
    "TASK_SUBMISSION_APPROVED",
    uid,
    {
      submissionId,
      points
    }
  );

  return successResponse({
    message: "Task approved. Entertainment points awarded.",
    submissionId,
    uid,
    awardedPoints: points,
    newPointsBalance: newBalance
  });
}

/* 9. REJECT TASK SUBMISSION */
async function rejectTaskSubmission(
  request,
  env,
  submissionId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!submissionId) {
    throw new APIError("Submission ID is required.", 400);
  }

  const submissionDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    submissionId
  );
  const submission = submissionDocument?.data || null;

  if (!submission) {
    throw new APIError("Task submission not found.", 404);
  }

  if (submission.status !== "pending") {
    throw new APIError(
      "Only pending submissions can be rejected.",
      400
    );
  }

  const reason = String(
    body.reason || "Task proof was not accepted."
  ).trim();

  const now = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    submissionId,
    {
      status: "rejected",
      rejectionReason: reason,
      rejectedBy: admin.uid,
      rejectedAt: now,
      updatedAt: now
    },
    submissionDocument.updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    "TASK_SUBMISSION_REJECTED",
    submission.uid || null,
    {
      submissionId,
      reason
    }
  );

  return successResponse({
    message: "Task submission rejected.",
    submissionId,
    status: "rejected",
    reason
  });
}

/* 10. CREATE ADMIN NOTIFICATION */
async function createAdminNotification(request, env) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  const title = String(body.title || "").trim();
  const message = String(body.message || body.body || "").trim();

  const audience = String(
    body.audience || "all"
  ).trim();

  const targetUid = body.targetUid
    ? String(body.targetUid).trim()
    : null;

  if (!title || title.length < 2) {
    throw new APIError(
      "Notification title is required.",
      400
    );
  }

  if (!message || message.length < 2) {
    throw new APIError(
      "Notification message is required.",
      400
    );
  }

  if (title.length > 120 || message.length > 2000) {
    throw new APIError(
      "Notification content is too long.",
      400
    );
  }

  if (!["all", "member"].includes(audience)) {
    throw new APIError(
      "Invalid notification audience.",
      400
    );
  }

  if (audience === "member" && !targetUid) {
    throw new APIError(
      "A target member ID is required.",
      400
    );
  }

  if (targetUid) {
    const targetUser = await firestoreGet(
      env,
      CONFIG.COLLECTIONS.USERS,
      targetUid
    );

    if (!targetUser) {
      throw new APIError(
        "Target member not found.",
        404
      );
    }
  }

  const notificationId = crypto.randomUUID();
  const now = new Date().toISOString();

  const notification = {
    title,
    message,
    audience,
    uid: audience === "member" ? targetUid : null,
    targetUid: audience === "member" ? targetUid : null,
    read: false,
    createdBy: admin.uid,
    createdAt: now
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId,
    notification
  );

  await createAdminLog(
    env,
    admin.uid,
    "NOTIFICATION_CREATED",
    targetUid,
    {
      notificationId,
      audience,
      title
    }
  );

  return successResponse({
    message: "Notification created successfully.",
    notificationId,
    audience
  }, 201);
}

/* 11. DELETE ADMIN NOTIFICATION */
async function deleteAdminNotification(
  request,
  env,
  notificationId
) {
  const admin = await authenticateAdmin(request, env);

  if (!notificationId) {
    throw new APIError(
      "Notification ID is required.",
      400
    );
  }

  const notificationDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId
  );
  const notification = notificationDocument?.data || null;

  if (!notification) {
    throw new APIError("Notification not found.", 404);
  }

  await firestoreDelete(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId
  );

  await createAdminLog(
    env,
    admin.uid,
    "NOTIFICATION_DELETED",
    notification.targetUid || notification.uid || null,
    {
      notificationId
    }
  );

  return successResponse({
    message: "Notification deleted successfully.",
    notificationId
  });
}

/* 12. GET ADMIN SYSTEM SUMMARY */
async function getAdminSystemSummary(request, env) {
  await authenticateAdmin(request, env);

  const [
    users,
    tasks,
    submissions,
    notifications,
    transactions
  ] = await Promise.all([
    firestoreGetAll(env, CONFIG.COLLECTIONS.USERS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.TASKS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.TASK_SUBMISSIONS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.NOTIFICATIONS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.TRANSACTIONS)
  ]);

  return successResponse({
    system: {
      service: CONFIG.SERVICE,
      version: CONFIG.VERSION,
      status: "online",
      registrationFee: CONFIG.REGISTRATION_FEE,
      minimumWithdrawal: CONFIG.MIN_WITHDRAWAL,
      taskRewardPoints: CONFIG.TASK_REWARD_POINTS,
      dailyTaskLimit: CONFIG.DAILY_TASK_LIMIT
    },
    counts: {
      users: users.length,
      activeUsers: users.filter(
        item => item.status === "active"
      ).length,
      tasks: tasks.length,
      activeTasks: tasks.filter(
        item => item.status === "active"
      ).length,
      taskSubmissions: submissions.length,
      pendingSubmissions: submissions.filter(
        item => item.status === "pending"
      ).length,
      notifications: notifications.length,
      transactions: transactions.length
    }
  });
}

/* =========================================================
END OF PART 8
========================================================= *//* =========================================================
PART 9 — MAIN WORKER, API ROUTES AND ERROR HANDLING
========================================================= */

/* 1. ROUTE PARAMETER HELPER */
function getRouteId(path, pattern) {
  const match = path.match(pattern);

  if (!match || !match[1]) {
    return null;
  }

  try {
    return decodeURIComponent(match[1]);
  } catch {
    throw new APIError("Invalid route parameter.", 400);
  }
}

/* 2. METHOD NOT ALLOWED */
function methodNotAllowed() {
  return new Response(
    JSON.stringify({
      success: false,
      error: "Method not allowed."
    }),
    {
      status: 405,
      headers: {
        "Content-Type": "application/json",
        "Allow": "GET, POST, PATCH, DELETE, OPTIONS"
      }
    }
  );
}

/* 3. NOT FOUND */
function routeNotFound() {
  return new Response(
    JSON.stringify({
      success: false,
      error: "API endpoint not found."
    }),
    {
      status: 404,
      headers: {
        "Content-Type": "application/json"
      }
    }
  );
}


/* =========================================================
   OFFERWALL.ME INTEGRATION — S2S POSTBACK + SIGNED WALL URL (v23.15.1)
   Private values are Cloudflare Worker secrets only:
   OFFERWALL_PUBLIC_KEY, OFFERWALL_PRIVATE_SECRET
========================================================= */
function md5Hex(input) {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = (((bytes.length + 8) >> 6) + 1) * 64;
  const data = new Uint8Array(paddedLen);
  data.set(bytes); data[bytes.length] = 0x80;
  const view = new DataView(data.buffer);
  view.setUint32(paddedLen - 8, bitLen >>> 0, true);
  view.setUint32(paddedLen - 4, Math.floor(bitLen / 4294967296), true);
  let a0=0x67452301, b0=0xefcdab89, c0=0x98badcfe, d0=0x10325476;
  const shifts=[7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21];
  const K=Array.from({length:64},(_,i)=>Math.floor(Math.abs(Math.sin(i+1))*4294967296)>>>0);
  for(let off=0;off<paddedLen;off+=64){
    const M=[]; for(let j=0;j<16;j++) M[j]=view.getUint32(off+j*4,true);
    let A=a0,B=b0,C=c0,D=d0;
    for(let i=0;i<64;i++){
      let F,g,sh;
      if(i<16){F=(B&C)|(~B&D);g=i;sh=shifts[i%4];}
      else if(i<32){F=(D&B)|(~D&C);g=(5*i+1)%16;sh=shifts[4+i%4];}
      else if(i<48){F=B^C^D;g=(3*i+5)%16;sh=shifts[8+i%4];}
      else{F=C^(B|~D);g=(7*i)%16;sh=shifts[12+i%4];}
      const x=(A+F+K[i]+M[g])>>>0;
      const rot=((x<<sh)|(x>>>(32-sh)))>>>0;
      const oldD=D; D=C; C=B; B=(B+rot)>>>0; A=oldD;
    }
    a0=(a0+A)>>>0;b0=(b0+B)>>>0;c0=(c0+C)>>>0;d0=(d0+D)>>>0;
  }
  return [a0,b0,c0,d0].map(n=>[0,8,16,24].map(k=>((n>>>k)&255).toString(16).padStart(2,'0')).join('')).join('');
}
function constantTimeEqual(a,b){
  a=String(a||'').toLowerCase();b=String(b||'').toLowerCase();
  if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;
}

/* OFFERWALL.ME CUSTOM CAMPAIGN FEEDS — credentials remain server-side */
async function offerwallIdentity(request, env) {
  const auth = await authenticateMember(request, env);
  const publicKey = String(env.OFFERWALL_PUBLIC_KEY || '').trim();
  const secret = String(env.OFFERWALL_PRIVATE_SECRET || '');
  const token = String(env.OFFERWALL_BEARER_TOKEN || '');
  if (!publicKey || !secret || !token) throw new APIError(503, 'Offerwall campaign feeds are not configured. Add the public key, private secret and bearer token to the Production Worker.');
  const expires = String(Math.floor(Date.now()/1000)+3600);
  const message = `offerwall-user-v1\n${publicKey}\n${auth.uid}\n${expires}`;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
  const signature = Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message)))).map(x=>x.toString(16).padStart(2,'0')).join('');
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Real-IP') || '';
  const country = String(request.cf?.country || '').toUpperCase();
  if (!ip || !/^[A-Z]{2}$/.test(country)) throw new APIError(400, 'Could not determine your IP address or country for partner campaign targeting.');
  return {auth, publicKey, token, ip, country, expires, signature};
}

const OFFERWALL_FEEDS = Object.freeze({
  offers: 'https://offerwall.me/offerapi.php',
  surveys: 'https://offerwall.me/surveyapi.php',
  videos: 'https://offerwall.me/api.php',
  shortlinks: 'https://offerwall.me/slapi.php',
  tasks: 'https://offerwall.me/taskapi.php'
});

async function getOfferwallCampaigns(request, env) {
  const category = new URL(request.url).searchParams.get('category') || 'all';
  const allowed = category === 'all' ? Object.keys(OFFERWALL_FEEDS) : [category];
  if (!allowed.every(k => OFFERWALL_FEEDS[k])) throw new APIError(400, 'Unknown campaign category.');
  const identity = await offerwallIdentity(request, env);
  const results = await Promise.all(allowed.map(async type => {
    const url = new URL(OFFERWALL_FEEDS[type]);
    Object.entries({api:identity.publicKey, token:identity.token, id:identity.auth.uid, ip:identity.ip, country:identity.country, identityExpires:identity.expires, identitySignature:identity.signature}).forEach(([k,v])=>url.searchParams.set(k,v));
    if (type === 'surveys') url.searchParams.set('user_agent', request.headers.get('User-Agent') || '');
    try {
      const response = await fetch(url.toString(), {headers:{'Accept':'application/json'}, signal:AbortSignal.timeout(12000)});
      const body = await response.json().catch(()=>({}));
      if (!response.ok || (body.status && Number(body.status)!==200)) return {type, campaigns:[], warning: body.message || body.error || `Provider returned ${response.status}`};
      const rows = Array.isArray(body.data) ? body.data : [];
      return {type, campaigns:rows.map((row,index)=>({
        id:String(row.id ?? row.campaign_id ?? `${type}-${index}`), type,
        title:String(row.title || row.name || row.shortlink || (type==='videos'?'Rewarded video':'Partner campaign')).slice(0,180),
        description:String(row.description || row.instructions || row.proof_text || '').slice(0,3000),
        instructions:String(row.instructions || '').slice(0,6000),
        image:String(row.image || '').startsWith('https://') ? String(row.image) : '',
        reward:CONFIG.TASK_REWARD_POINTS, rewardPoints:CONFIG.TASK_REWARD_POINTS,
        duration:row.loi ?? row.duration ?? null,
        proofType:String(row.proof_type || ''), proofText:String(row.proof_text || ''),
        hasUrl:row.has_url === true || Boolean(row.url),
        url:String(row.url || ''),
        expiresAt:Number(row.launch_expires_at || 0),
        provider:String(row.provider || ''),
        steps:Array.isArray(row.steps)?row.steps:[]
      }))};
    } catch (error) { return {type, campaigns:[], warning:'Could not contact campaign provider.'}; }
  }));
  const allCampaigns = results.flatMap(x=>x.campaigns).filter(c=>c.id && c.url && /^https:\/\//i.test(c.url));
  const uniqueCampaigns = [...new Map(allCampaigns.map(c=>[`${c.type}:${c.id}`,c])).values()];
  const today = kinshasaDateKey();
  const postbacks = await firestoreGetAll(env, 'offerwallPostbacks');
  const todays = postbacks.filter(p=>p.subId===identity.auth.uid && p.dateKey===today && p.status==='1');
  const reversed = new Set(postbacks.filter(p=>p.subId===identity.auth.uid && p.status==='2').map(p=>p.transId));
  const completed = todays.filter(p=>!reversed.has(p.transId)).length;
  const remaining = Math.max(0, CONFIG.DAILY_TASK_LIMIT-completed);
  const campaigns = uniqueCampaigns.slice(0, remaining);
  return successResponse({country:identity.country, campaigns, dailyProgress:{completed,limit:CONFIG.DAILY_TASK_LIMIT,remaining}, rewardPerTask:CONFIG.TASK_REWARD_POINTS, categories:results.map(x=>({type:x.type,count:x.campaigns.length})), warnings:results.filter(x=>x.warning).map(x=>({type:x.type,message:x.warning}))});
}

async function submitOfferwallPartnerTask(request, env) {
  const rawBody = await request.text();
  if (rawBody.length > 7_500_000) throw new APIError(413, 'Task proof upload is too large.');
  let body; try { body = JSON.parse(rawBody || '{}'); } catch { throw new APIError(400, 'Invalid task submission data.'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new APIError(400, 'Invalid task submission data.');
  const taskId = String(body.taskId || '').trim();
  const proof = String(body.proof || '').trim();
  const imageBase64 = String(body.proofImageBase64 || '').trim();
  if (!taskId || (!proof && !imageBase64) || proof.length > 5000) throw new APIError(400, 'Task ID and proof are required.');
  const identity = await offerwallIdentity(request, env);
  const common = {api:identity.publicKey,token:identity.token,id:identity.auth.uid,identityExpires:identity.expires,identitySignature:identity.signature,country:identity.country,task_id:taskId,ip:identity.ip};
  let response;
  if (imageBase64) {
    const mime = String(body.proofImageMime || '').toLowerCase();
    const filename = String(body.proofImageName || 'proof.png').replace(/[^a-z0-9._-]/gi,'_').slice(0,100);
    if (!['image/jpeg','image/png','image/webp'].includes(mime) || imageBase64.length > 7_000_000) throw new APIError(400, 'Image proof must be JPG, PNG or WEBP and no larger than 5 MB.');
    const binary = atob(imageBase64.replace(/^data:[^,]+,/,''));
    const bytes = new Uint8Array(binary.length); for (let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i);
    if (bytes.byteLength > 5*1024*1024) throw new APIError(413, 'Image proof exceeds 5 MB.');
    const form = new FormData();
    Object.entries(common).forEach(([k,v])=>form.append(k,String(v)));
    form.append('proofImage', new Blob([bytes],{type:mime}), filename);
    response = await fetch('https://offerwall.me/tasksubmit.php', {method:'POST',headers:{'Accept':'application/json'},body:form});
  } else {
    response = await fetch('https://offerwall.me/tasksubmit.php', {method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({...common,proof})});
  }
  const result = await response.json().catch(()=>({}));
  if (!response.ok || (result.status && Number(result.status)!==200)) throw new APIError(response.status>=400?502:400, String(result.message || result.error || 'Offerwall.me could not accept this proof.'));
  return successResponse({provider:'Offerwall.me', result, message:'Proof submitted to Offerwall.me. Reward is credited only after a verified provider postback.'});
}

async function getOfferwallSignedUrl(request, env) {
  const auth=await authenticateMember(request,env);
  const publicKey=String(env.OFFERWALL_PUBLIC_KEY||'').trim();
  const secret=String(env.OFFERWALL_PRIVATE_SECRET||'');
  if(!publicKey||!secret) throw new APIError(503,'Offerwall integration is not configured yet.');
  const expires=String(Math.floor(Date.now()/1000)+3600);
  const message=`offerwall-user-v1\n${publicKey}\n${auth.uid}\n${expires}`;
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const sig=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(message)))).map(x=>x.toString(16).padStart(2,'0')).join('');
  const wallUrl=`https://offerwall.me/offerwall/${encodeURIComponent(publicKey)}/${encodeURIComponent(auth.uid)}?identityExpires=${expires}&identitySignature=${sig}`;
  return successResponse({url:wallUrl,expiresAt:Number(expires),provider:'Offerwall.me'});
}
async function handleOfferwallPostback(request, env) {
  if(!['GET','POST'].includes(request.method)) return new Response('Method not allowed',{status:405});
  const secret=String(env.OFFERWALL_PRIVATE_SECRET||'');
  if(!secret) return new Response('Not configured',{status:503});
  let params;
  if(request.method==='POST'){
    const ct=(request.headers.get('content-type')||'').toLowerCase();
    if(ct.includes('application/json')){const b=await request.json();params=new URLSearchParams(Object.entries(b).map(([k,v])=>[k,String(v)]));}
    else {const raw=await request.text();params=new URLSearchParams(raw);}
  } else params=new URL(request.url).searchParams;
  const subId=String(params.get('subId')||'');
  const transId=String(params.get('transId')||'');
  const rewardRaw=String(params.get('reward')||'');
  const status=String(params.get('status')||'1');
  const signature=String(params.get('signature')||'');
  if(!subId||!transId||!rewardRaw||!signature||!['1','2'].includes(status)) return new Response('Missing or invalid parameters',{status:400});
  if(!/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(rewardRaw)) return new Response('Invalid reward',{status:400});
  const providerReward=Number(rewardRaw);
  if(!Number.isFinite(providerReward)||providerReward<=0||providerReward>10000000) return new Response('Invalid reward',{status:400});
  const expected=md5Hex(subId+transId+rewardRaw+secret);
  if(!constantTimeEqual(expected,signature)) return new Response('Invalid signature',{status:403});
  const eventId=md5Hex(transId+':'+status);
  const collection='offerwallPostbacks';
  const prior=await firestoreGet(env,collection,eventId);
  if(prior) return new Response('ok',{status:200,headers:{'Content-Type':'text/plain'}});
  const member=await firestoreGet(env,CONFIG.COLLECTIONS.USERS,subId);
  if(!member) return new Response('Unknown member',{status:404});
  const now=nowISO();
  const today=kinshasaDateKey(new Date(now));
  const history=await firestoreGetAll(env,collection);
  const todaysApproved=history.filter(p=>p.subId===subId && p.dateKey===today && p.status==='1');
  const todaysReversed=new Set(history.filter(p=>p.subId===subId && p.status==='2').map(p=>p.transId));
  const completedToday=todaysApproved.filter(p=>!todaysReversed.has(p.transId)).length;
  if(status==='1' && completedToday>=CONFIG.DAILY_TASK_LIMIT){
    const capped={provider:'offerwall.me',subId,transId,status:'capped',dateKey:today,providerReward,pointsAwarded:0,offerName:String(params.get('offer_name')||'Offerwall completion').slice(0,180),createdAt:now};
    try { await firestoreCommit(env,[{update:{name:firestoreDocumentName(collection,eventId),fields:encodeFirestoreFields(capped)},currentDocument:{exists:false}}]); }
    catch(e){ const dupe=await firestoreGet(env,collection,eventId); if(!dupe) return new Response('Temporary processing error',{status:503}); }
    return new Response('ok',{status:200,headers:{'Content-Type':'text/plain'}});
  }
  const reward=CONFIG.TASK_REWARD_POINTS;
  const current=getPointsBalance(member.data);
  const delta=status==='2'?-reward:reward;
  if(status==='2' && current<reward) return new Response('Insufficient points for reversal',{status:409});
  const next=current+delta;
  const transDocId=`offerwall_${eventId}`;
  const postback={provider:'offerwall.me',subId,transId,status,reward,pointsAwarded:reward,providerReward,dateKey:today,rewardName:'GAEL TECH TASK POINTS',offerName:String(params.get('offer_name')||'Offerwall completion').slice(0,180),offerType:String(params.get('offer_type')||'offer').slice(0,40),createdAt:now};
  const walletField=member.data.entertainmentPoints!==undefined?'entertainmentPoints':'pointsBalance';
  try{
    await firestoreCommit(env,[
      {update:{name:firestoreDocumentName(CONFIG.COLLECTIONS.USERS,subId),fields:encodeFirestoreFields({[walletField]:next,entertainmentPoints:next,pointsBalance:next,updatedAt:now})},currentDocument:{updateTime:member.updateTime}},
      {update:{name:firestoreDocumentName(CONFIG.COLLECTIONS.TRANSACTIONS,transDocId),fields:encodeFirestoreFields({uid:subId,type:status==='2'?'offerwall_reversal':'offerwall_reward',direction:status==='2'?'debit':'credit',amount:reward,currency:'POINTS',status:'completed',description:status==='2'?'Offerwall.me reward reversal':`Offerwall.me: ${postback.offerName}`,referenceId:transId,createdAt:now})},currentDocument:{exists:false}},
      {update:{name:firestoreDocumentName(collection,eventId),fields:encodeFirestoreFields(postback)},currentDocument:{exists:false}}
    ]);
  }catch(e){
    const duplicate=await firestoreGet(env,collection,eventId);
    if(duplicate) return new Response('ok',{status:200,headers:{'Content-Type':'text/plain'}});
    console.error('Offerwall postback commit failed',e?.message||e);
    return new Response('Temporary processing error',{status:503});
  }
  return new Response('ok',{status:200,headers:{'Content-Type':'text/plain'}});
}


/* 4. MAIN API ROUTER */
async function handleAPI(request, env) {
  const url = new URL(request.url);

  let path = url.pathname
    .replace(/\/+/g, "/")
    .replace(/\/+$/, "") || "/";

  if (
    path.startsWith("/admin/") ||
    path.startsWith("/member/") ||
    path.startsWith("/staff/")
  ) {
    path = "/api" + path;
  }

  // Backward-compatible aliases
  if (path === "/api/member") {
    path = "/api/member/dashboard";
  }

  if (path === "/tasks") {
    path = "/api/member/tasks";
  }

  if (path === "/tasks/submit") {
    path = "/api/member/tasks/submit";
  }

  if (path === "/withdrawals") {
    path = "/api/member/withdrawals";
  }

  const method = request.method.toUpperCase();

  /* OFFERWALL.ME SERVER-TO-SERVER REWARD CALLBACK */
  if (path === "/api/offerwall/postback") return handleOfferwallPostback(request, env);

  /* AUTHENTICATED OFFERWALL CAMPAIGN FEEDS AND TASK SUBMISSION */
  if (path === "/api/member/offerwall/campaigns" && method === "GET") return getOfferwallCampaigns(request, env);
  if (path === "/api/member/offerwall/task-submit" && method === "POST") return submitOfferwallPartnerTask(request, env);

  /* AUTHENTICATED SIGNED OFFERWALL LAUNCH URL */
  if (path === "/api/member/offerwall/url" && method === "GET") return getOfferwallSignedUrl(request, env);

  /* HEALTH CHECK */
  if (
    path === "/" ||
    path === "/health" ||
    path === "/api/health"
  ) {
    if (method !== "GET") {
      return methodNotAllowed();
    }

    return successResponse({
      service: CONFIG.SERVICE,
      version: CONFIG.VERSION,
      status: "online",
      verificationRequired: false,
      features: [
        "firebase-authentication",
        "member-registration",
        "manual-registration-payment",
        "admin-user-management",
        "registration-payment-approval",
        "deposit-management",
        "withdrawal-management",
        "referral-commissions",
        "task-management",
        "entertainment-points",
        "member-notifications",
        "admin-activity-logs",
        "member-support-tickets",
        "admin-support-ticket-management"
      ]
    });
  }

  /* MEMBER REGISTRATION */
  if (
    path === "/api/member/register" &&
    method === "POST"
  ) {
    return registerMember(request, env);
  }

  /* MEMBER PROFILE */
  if (
    path === "/api/member/profile" &&
    method === "GET"
  ) {
    return getMemberProfile(request, env);
  }

  if (
    path === "/api/member/profile" &&
    method === "PATCH"
  ) {
    return updateMemberProfile(request, env);
  }

  /* MEMBER DASHBOARD */
  if (
    path === "/api/member/dashboard" &&
    method === "GET"
  ) {
    return getMemberDashboard(request, env);
  }

  /* REGISTRATION PAYMENT */
  if (
    path === "/api/member/registration-payment" &&
    method === "POST"
  ) {
    return submitRegistrationPayment(request, env);
  }

  /* MEMBER REFERRALS */
  if (
    path === "/api/member/referrals" &&
    method === "GET"
  ) {
    return getMemberReferrals(request, env);
  }

  /* MEMBER DEPOSITS — DISABLED: GAEL TECH does not offer wallet top-ups. */
  if (path === "/api/member/deposits" && ["GET", "POST"].includes(method)) {
    throw new APIError(410, "Les dépôts de portefeuille ne sont pas disponibles sur GAEL TECH. Utilisez uniquement le paiement d'inscription si nécessaire.");
  }

  /* MEMBER WITHDRAWALS */
  if (
    path === "/api/member/withdrawals" &&
    method === "GET"
  ) {
    return getMemberWithdrawals(request, env);
  }

  if (
    path === "/api/member/withdrawals" &&
    method === "POST"
  ) {
    return createWithdrawalRequest(request, env);
  }

  /* MEMBER TRANSACTIONS */
  if (
    path === "/api/member/transactions" &&
    method === "GET"
  ) {
    return getMemberTransactions(request, env);
  }

  /* MEMBER NOTIFICATIONS */
  if (
    path === "/api/member/notifications" &&
    method === "GET"
  ) {
    return getMemberNotifications(request, env);
  }

  const memberNotificationReadId = getRouteId(
    path,
    /^\/api\/member\/notifications\/([^/]+)\/read$/
  );

  if (
    memberNotificationReadId &&
    method === "POST"
  ) {
    return markNotificationAsRead(
      request,
      env,
      memberNotificationReadId
    );
  }

  /* MEMBER TASKS */
  if (
    path === "/api/member/tasks" &&
    method === "GET"
  ) {
    return getMemberTasks(request, env);
  }

  if (
    path === "/api/member/tasks/submit" &&
    method === "POST"
  ) {
    return submitMemberTask(request, env);
  }

  if (
    path === "/api/member/task-submissions" &&
    method === "GET"
  ) {
    return getMemberTaskSubmissions(request, env);
  }

  /* MEMBER SUPPORT TICKETS */
  if (path === "/api/member/support-tickets" && method === "GET") {
    return getMemberSupportTickets(request, env);
  }
  if (path === "/api/member/support-tickets" && method === "POST") {
    return createMemberSupportTicket(request, env);
  }
  const memberSupportTicketId = getRouteId(path, /^\/api\/member\/support-tickets\/([^/]+)\/reply$/);
  if (memberSupportTicketId && method === "POST") {
    return replyMemberSupportTicket(request, env, memberSupportTicketId);
  }

  /* ADMIN SUPPORT TICKETS */
  if (path === "/api/admin/support-tickets" && method === "GET") {
    return getAdminSupportTickets(request, env);
  }
  const adminSupportTicketId = getRouteId(path, /^\/api\/admin\/support-tickets\/([^/]+)$/);
  if (adminSupportTicketId && method === "PATCH") {
    return updateAdminSupportTicket(request, env, adminSupportTicketId);
  }

  
/* STAFF SELF-SERVICE WORKSPACE — each record is scoped to the authenticated staff email. */
async function authenticateStaffSelf(request, env) {
  const identity = await getFirebaseIdentity(request, env);
  if (!identity.emailVerified) throw new APIError(403, "Verify your email address first.");
  if (identity.email === normalizeEmail(CONFIG.ADMIN_EMAIL)) return { ...identity, isOwner: true, name: "GAEL TECH Founder", role: "owner" };
  const rec = await firestoreGet(env, "admin_staff", identity.email);
  if (!rec || rec.data?.active !== true) throw new APIError(403, "Active staff access is required.");
  const role = String(rec.data.role || "");
  if (!Object.prototype.hasOwnProperty.call(STAFF_ROLE_PERMISSIONS, role)) throw new APIError(403, "Staff role is not configured.");
  return { ...identity, name: rec.data.name || identity.email, role };
}
async function getStaffWorkspace(request, env) {
  const s = await authenticateStaffSelf(request, env);
  const [tasks, attendance, messages, activity] = await Promise.all([
    firestoreGetAll(env, "staff_tasks"), firestoreGetAll(env, "staff_attendance"),
    firestoreGetAll(env, "staff_messages"), firestoreGetAll(env, "admin_activity_logs").catch(()=>[])
  ]);
  const mine = tasks.filter(x => x.staffEmail === s.email).sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||""));
  const myAttendance = attendance.filter(x => x.staffEmail === s.email).sort((a,b)=>(b.updatedAt||"").localeCompare(a.updatedAt||""));
  const feed = messages.sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||"")).slice(0,50);
  const myActivity = activity.filter(x => x.actorEmail === s.email || x.actor === s.email).sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||"")).slice(0,20);
  return jsonResponse({ success:true, profile:{name:s.name,email:s.email,role:s.role}, tasks:mine, attendance:myAttendance.slice(0,30), messages:feed, activity:myActivity,
    stats:{totalTasks:mine.length,completedTasks:mine.filter(x=>x.status==="completed").length,pendingTasks:mine.filter(x=>x.status!=="completed").length,attendanceDays:myAttendance.length} });
}
async function createStaffTask(request, env) {
  const s=await authenticateStaffSelf(request,env); const b=await readJSON(request);
  const title=String(b.title||"").trim().slice(0,120); const details=String(b.details||"").trim().slice(0,1000);
  if(!title) throw new APIError(400,"Task title is required.");
  const id=crypto.randomUUID(); const now=new Date().toISOString();
  const doc={id,title,details,status:"pending",staffEmail:s.email,staffName:s.name,createdAt:now,updatedAt:now,source:"staff_self_report"};
  await firestoreSafeCreate(env,"staff_tasks",id,doc); return jsonResponse({success:true,task:doc},201);
}
async function updateStaffTask(request, env, id) {
  const s=await authenticateStaffSelf(request,env); const cur=await firestoreGet(env,"staff_tasks",id);
  if(!cur || cur.data.staffEmail!==s.email) throw new APIError(404,"Task not found.");
  const b=await readJSON(request); const status=String(b.status||"");
  if(!["pending","in_progress","completed"].includes(status)) throw new APIError(400,"Invalid task status.");
  const updates={status,updatedAt:new Date().toISOString()};
  await firestoreUpdate(env,"staff_tasks",id,updates,cur.updateTime); return jsonResponse({success:true,id,...updates});
}
async function recordStaffAttendance(request, env) {
  const s=await authenticateStaffSelf(request,env); const b=await readJSON(request); const action=String(b.action||"");
  if(!["check_in","check_out"].includes(action)) throw new APIError(400,"Invalid attendance action.");
  const day=new Date().toISOString().slice(0,10); const id=encodeURIComponent(s.email+"_"+day); const cur=await firestoreGet(env,"staff_attendance",id); const now=new Date().toISOString();
  const old=cur?.data||{}; if(action==="check_in" && old.checkIn) throw new APIError(409,"You have already checked in today.");
  if(action==="check_out" && !old.checkIn) throw new APIError(409,"Check in before checking out."); if(action==="check_out" && old.checkOut) throw new APIError(409,"You have already checked out today.");
  const doc={...old,id,staffEmail:s.email,staffName:s.name,date:day,checkIn:action==="check_in"?now:old.checkIn,checkOut:action==="check_out"?now:(old.checkOut||null),updatedAt:now};
  if(cur) await firestoreUpdate(env,"staff_attendance",id,doc,cur.updateTime); else await firestoreSafeCreate(env,"staff_attendance",id,doc);
  return jsonResponse({success:true,attendance:doc});
}
async function getStaffMessages(request, env) { const s=await authenticateStaffSelf(request,env); const all=await firestoreGetAll(env,"staff_messages"); return jsonResponse({success:true,messages:all.sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||"")).slice(0,50)}); }
async function postStaffMessage(request, env) { const s=await authenticateStaffSelf(request,env); const b=await readJSON(request); const message=String(b.message||"").trim().slice(0,1000); if(!message) throw new APIError(400,"Message cannot be empty."); const id=crypto.randomUUID(), now=new Date().toISOString(); const doc={id,message,staffEmail:s.email,staffName:s.name,role:s.role,createdAt:now}; await firestoreSafeCreate(env,"staff_messages",id,doc); return jsonResponse({success:true,message:doc},201); }

async function getStaffDepartmentWorkspace(request, env) {
  const s = await authenticateStaffSelf(request, env);
  if (!["human_resources", "marketing"].includes(s.role)) throw new APIError(403, "Cet espace est réservé aux directions RH et Marketing.");
  const all = await firestoreGetAll(env, "staff_department_items");
  const items = all.filter(x => x.department === s.role).sort((a,b)=>(b.updatedAt||b.createdAt||"").localeCompare(a.updatedAt||a.createdAt||""));
  return jsonResponse({ success:true, department:s.role, items:items.slice(0,200) });
}
async function getStaffHRDirectory(request, env) {
  const s = await authenticateStaffSelf(request, env);
  if (s.role !== "human_resources") throw new APIError(403, "Cet espace est réservé à la Direction des Ressources Humaines.");
  const [staff, attendance, tasks] = await Promise.all([
    firestoreList(env, "admin_staff", 500),
    firestoreGetAll(env, "staff_attendance"),
    firestoreGetAll(env, "staff_tasks")
  ]);
  const directory = staff.map(person => {
    const email = String(person.email || "").toLowerCase();
    const ownAttendance = attendance.filter(x => String(x.staffEmail || "").toLowerCase() === email);
    const ownTasks = tasks.filter(x => String(x.staffEmail || "").toLowerCase() === email);
    return {
      name: person.name || "—", email: person.email || "—", role: person.role || "—",
      active: person.active === true, emailVerified: person.emailVerified === true,
      attendanceDays: ownAttendance.length,
      completedTasks: ownTasks.filter(x => x.status === "completed").length,
      pendingTasks: ownTasks.filter(x => x.status !== "completed").length,
      lastAttendance: ownAttendance.sort((a,b)=>(b.updatedAt||"").localeCompare(a.updatedAt||""))[0]?.date || null
    };
  });
  return jsonResponse({ success:true, staff:directory });
}

async function createStaffDepartmentItem(request, env) {
  const s = await authenticateStaffSelf(request, env);
  if (!["human_resources", "marketing"].includes(s.role)) throw new APIError(403, "Cet espace est réservé aux directions RH et Marketing.");
  const b = await readJSON(request);
  const title = String(b.title||"").trim().slice(0,140);
  const description = String(b.description||"").trim().slice(0,2000);
  const kind = s.role === "human_resources" ? "recruitment_plan" : "campaign_content";
  if (!title || !description) throw new APIError(400, "Le titre et la description sont obligatoires.");
  const now = new Date().toISOString(), id = crypto.randomUUID();
  const item = { id, department:s.role, kind, title, description, status:"draft", targetDate:String(b.targetDate||"").slice(0,10)||null, createdBy:s.email, createdAt:now, updatedAt:now };
  await firestoreSafeCreate(env, "staff_department_items", id, item);
  await createAdminLog(env, s.uid, "department_item_created", id, { department:s.role, kind, title });
  return jsonResponse({ success:true, item }, 201);
}

/* STAFF SELF-SERVICE IDENTITY — used to route staff away from the member dashboard. */
async function getStaffSelf(request, env) {
  const identity = await getFirebaseIdentity(request, env);
  if (!identity.emailVerified) throw new APIError(403, "Verify your staff email address before using the staff dashboard.");
  if (identity.email === normalizeEmail(CONFIG.ADMIN_EMAIL)) {
    return jsonResponse({ success: true, isOwner: true, role: "owner", name: "GAEL TECH Founder", email: identity.email });
  }
  const staff = await firestoreGet(env, "admin_staff", identity.email);
  if (!staff || staff.data?.active !== true) {
    return jsonResponse({ success: true, isStaff: false });
  }
  const role = String(staff.data.role || "");
  if (!Object.prototype.hasOwnProperty.call(STAFF_ROLE_PERMISSIONS, role)) throw new APIError(403, "Your staff role is not configured. Contact the platform owner.");
  if (!staff.data.emailVerifiedAt) {
    await firestoreUpdate(env, "admin_staff", identity.email, { emailVerifiedAt: new Date().toISOString(), emailVerified: true, lastLoginAt: new Date().toISOString() }, staff.updateTime);
  } else {
    await firestoreUpdate(env, "admin_staff", identity.email, { lastLoginAt: new Date().toISOString() }, staff.updateTime).catch(()=>{});
  }
  return jsonResponse({ success: true, isStaff: true, emailVerified: true, name: staff.data.name || identity.email, email: identity.email, role, permissions: STAFF_ROLE_PERMISSIONS[role] });
}

/* STAFF WORKSPACE SELF-SERVICE */
  if (path === "/api/staff/me" && method === "GET") return getStaffSelf(request, env);
  if (path === "/api/staff/workspace" && method === "GET") return getStaffWorkspace(request, env);
  if (path === "/api/staff/department-workspace" && method === "GET") return getStaffDepartmentWorkspace(request, env);
  if (path === "/api/staff/department-workspace" && method === "POST") return createStaffDepartmentItem(request, env);
  if (path === "/api/staff/hr-directory" && method === "GET") return getStaffHRDirectory(request, env);
  if (path === "/api/staff/tasks" && method === "POST") return createStaffTask(request, env);
  const ownStaffTask = getRouteId(path, /^\/api\/staff\/tasks\/([^/]+)$/);
  if (ownStaffTask && method === "PATCH") return updateStaffTask(request, env, ownStaffTask);
  if (path === "/api/staff/attendance" && method === "POST") return recordStaffAttendance(request, env);
  if (path === "/api/staff/messages" && method === "GET") return getStaffMessages(request, env);
  if (path === "/api/staff/messages" && method === "POST") return postStaffMessage(request, env);

/* OWNER-ONLY STAFF MANAGEMENT */
  if (path === "/api/admin/staff" && method === "GET") return getAdminStaff(request, env);
  if (path === "/api/admin/staff" && method === "POST") return createAdminStaff(request, env);
  if (path === "/api/admin/staff/monitor" && method === "GET") return getAdminStaffMonitor(request, env);
  if (path === "/api/admin/staff/tasks" && method === "POST") return assignAdminStaffTask(request, env);
  const staffEmail = getRouteId(path, /^\/api\/admin\/staff\/([^/]+)$/);
  if (staffEmail && method === "PATCH") return updateAdminStaff(request, env, staffEmail);

  /* ADMIN DASHBOARD */
  if (
    (
      path === "/api/admin/dashboard" ||
      path === "/api/admin/overview"
    ) &&
    method === "GET"
  ) {
    return getAdminDashboard(request, env);
  }

  if (
    path === "/api/admin/system" &&
    method === "GET"
  ) {
    return getAdminSystemSummary(request, env);
  }

  /* ADMIN USERS */
  if (
    path === "/api/admin/users" &&
    method === "GET"
  ) {
    return getAdminUsers(request, env);
  }

  const adminUserStatusId = getRouteId(
    path,
    /^\/api\/admin\/users\/([^/]+)\/status$/
  );

  if (
    adminUserStatusId &&
    method === "PATCH"
  ) {
    return updateUserStatus(
      request,
      env,
      adminUserStatusId
    );
  }

  const adminUserDetailsId = getRouteId(
    path,
    /^\/api\/admin\/users\/([^/]+)$/
  );

  if (
    adminUserDetailsId &&
    method === "GET"
  ) {
    return getAdminUserDetails(
      request,
      env,
      adminUserDetailsId
    );
  }

  if (
    adminUserDetailsId &&
    method === "PATCH"
  ) {
    return updateAdminUser(
      request,
      env,
      adminUserDetailsId
    );
  }

  /* ADMIN REGISTRATION PAYMENTS */
  if (
    path === "/api/admin/registration-payments" &&
    method === "GET"
  ) {
    return getAdminRegistrationPayments(request, env);
  }

  const registrationPaymentApproveId = getRouteId(
    path,
    /^\/api\/admin\/registration-payments\/([^/]+)\/approve$/
  );

  if (
    registrationPaymentApproveId &&
    method === "POST"
  ) {
    return approveRegistrationPayment(
      request,
      env,
      registrationPaymentApproveId
    );
  }

  const registrationPaymentRejectId = getRouteId(
    path,
    /^\/api\/admin\/registration-payments\/([^/]+)\/reject$/
  );

  if (
    registrationPaymentRejectId &&
    method === "POST"
  ) {
    return rejectRegistrationPayment(
      request,
      env,
      registrationPaymentRejectId
    );
  }

  /* ADMIN DEPOSITS — DISABLED: legacy deposit records are retained but cannot be processed. */
  if (path.startsWith("/api/admin/deposits")) {
    throw new APIError(410, "La gestion des dépôts de portefeuille est désactivée.");
  }

  /* ADMIN WITHDRAWALS */
  if (
    path === "/api/admin/withdrawals" &&
    method === "GET"
  ) {
    return getAdminWithdrawals(request, env);
  }

  if (
    path === "/api/admin/withdrawals/summary" &&
    method === "GET"
  ) {
    return getWithdrawalSummary(request, env);
  }

  const withdrawalApproveId = getRouteId(
    path,
    /^\/api\/admin\/withdrawals\/([^/]+)\/approve$/
  );

  if (
    withdrawalApproveId &&
    method === "POST"
  ) {
    return approveWithdrawal(
      request,
      env,
      withdrawalApproveId
    );
  }

  const withdrawalRejectId = getRouteId(
    path,
    /^\/api\/admin\/withdrawals\/([^/]+)\/reject$/
  );

  if (
    withdrawalRejectId &&
    method === "POST"
  ) {
    return rejectWithdrawal(
      request,
      env,
      withdrawalRejectId
    );
  }

  const withdrawalPaidId = getRouteId(
    path,
    /^\/api\/admin\/withdrawals\/([^/]+)\/paid$/
  );

  if (
    withdrawalPaidId &&
    method === "POST"
  ) {
    return markWithdrawalAsPaid(
      request,
      env,
      withdrawalPaidId
    );
  }

  const withdrawalDetailsId = getRouteId(
    path,
    /^\/api\/admin\/withdrawals\/([^/]+)$/
  );

  if (
    withdrawalDetailsId &&
    method === "GET"
  ) {
    return getAdminWithdrawalDetails(
      request,
      env,
      withdrawalDetailsId
    );
  }

  /* ADMIN REFERRALS */
  if (
    path === "/api/admin/referrals" &&
    method === "GET"
  ) {
    return getAdminReferrals(request, env);
  }

  /* ADMIN TRANSACTIONS */
  if (
    path === "/api/admin/transactions" &&
    method === "GET"
  ) {
    return getAdminTransactions(request, env);
  }

  /* ADMIN TASKS */
  if (
    path === "/api/admin/tasks" &&
    method === "GET"
  ) {
    return getAdminTasks(request, env);
  }

  if (
    path === "/api/admin/tasks" &&
    method === "POST"
  ) {
    return createAdminTask(request, env);
  }

  const adminTaskId = getRouteId(
    path,
    /^\/api\/admin\/tasks\/([^/]+)$/
  );

  if (
    adminTaskId &&
    method === "PATCH"
  ) {
    return updateAdminTask(
      request,
      env,
      adminTaskId
    );
  }

  /* ADMIN TASK SUBMISSIONS */
  if (
    path === "/api/admin/task-submissions" &&
    method === "GET"
  ) {
    return getAdminTaskSubmissions(request, env);
  }

  const taskSubmissionApproveId = getRouteId(
    path,
    /^\/api\/admin\/task-submissions\/([^/]+)\/approve$/
  );

  if (
    taskSubmissionApproveId &&
    method === "POST"
  ) {
    return approveTaskSubmission(
      request,
      env,
      taskSubmissionApproveId
    );
  }

  const taskSubmissionRejectId = getRouteId(
    path,
    /^\/api\/admin\/task-submissions\/([^/]+)\/reject$/
  );

  if (
    taskSubmissionRejectId &&
    method === "POST"
  ) {
    return rejectTaskSubmission(
      request,
      env,
      taskSubmissionRejectId
    );
  }

  /* ADMIN NOTIFICATIONS */
  if (
    path === "/api/admin/notifications" &&
    method === "GET"
  ) {
    return getAdminNotifications(request, env);
  }

  if (
    path === "/api/admin/notifications" &&
    method === "POST"
  ) {
    return createAdminNotification(request, env);
  }

  const adminNotificationDeleteId = getRouteId(
    path,
    /^\/api\/admin\/notifications\/([^/]+)$/
  );

  if (
    adminNotificationDeleteId &&
    method === "DELETE"
  ) {
    return deleteAdminNotification(
      request,
      env,
      adminNotificationDeleteId
    );
  }

  /* ADMIN ACTIVITY LOGS */
  if (
    path === "/api/admin/activity-logs" &&
    method === "GET"
  ) {
    return getAdminActivityLogs(request, env);
  }

  return routeNotFound();
}

/* =========================================================
SECURITY HARDENING — ORIGIN CHECK + BEST-EFFORT LOCAL RATE LIMITING

This in-memory limiter is per Worker isolate and is not a global or durable
rate limit. Configure Cloudflare platform rate limiting or a Durable Object
for production-wide abuse controls. Authentication and authorization remain
required regardless of rate-limit configuration.
========================================================= */
const SECURITY_RATE_BUCKETS = new Map();
const SECURITY_RATE_WINDOW_MS = 60_000;
const SECURITY_RATE_MAX_GET = 120;
const SECURITY_RATE_MAX_WRITE = 30;

function checkRequestSecurity(request) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== CONFIG.ALLOWED_ORIGIN) {
    throw new APIError(403, "Request origin is not allowed.");
  }

  const ip = request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() || "unknown";
  const method = request.method.toUpperCase();
  const bucketType = ["GET", "HEAD"].includes(method) ? "read" : "write";
  const key = `${ip}:${bucketType}`;
  const now = Date.now();
  let bucket = SECURITY_RATE_BUCKETS.get(key);

  if (!bucket || now - bucket.startedAt >= SECURITY_RATE_WINDOW_MS) {
    bucket = { startedAt: now, count: 0 };
  }
  bucket.count += 1;
  SECURITY_RATE_BUCKETS.set(key, bucket);

  // Periodically discard expired entries to keep memory bounded.
  if (SECURITY_RATE_BUCKETS.size > 5000) {
    for (const [k, v] of SECURITY_RATE_BUCKETS) {
      if (now - v.startedAt >= SECURITY_RATE_WINDOW_MS) SECURITY_RATE_BUCKETS.delete(k);
    }
  }

  const limit = bucketType === "read" ? SECURITY_RATE_MAX_GET : SECURITY_RATE_MAX_WRITE;
  if (bucket.count > limit) {
    throw new APIError(429, "Too many requests. Please wait one minute and try again.");
  }
}

/* =========================================================
GAEL TECH WORKER — ENTRY POINT
========================================================= */

var worker_default = {
  async scheduled(controller, env, ctx) {
    const result = await generateDailyTasks(env, new Date(controller?.scheduledTime || Date.now()));
    console.log("GAEL TECH daily task generation:", JSON.stringify(result));
  },
  async fetch(request, env, ctx) {

    // CORS preflight
    if (request.method === "OPTIONS") {
      return handleOptions(request);
    }

    try {
      checkRequestSecurity(request);
      const response = await handleAPI(request, env);

      const headers = new Headers(response.headers);
      const cors = getCORSHeaders(request);

      for (const [key, value] of cors.entries()) {
        headers.set(key, value);
      }

      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("X-Frame-Options", "DENY");
      headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
      headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
      headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
      headers.set("Cache-Control", "no-store");

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
      });

    } catch (error) {
      console.error("GAEL TECH API ERROR:", error);

      const status =
        Number(error.status || error.statusCode) || 500;

      const safeStatus =
        status >= 400 && status <= 599 ? status : 500;

      const message =
        safeStatus === 500
          ? "An internal server error occurred."
          : error.message || "Request failed.";

      const headers = new Headers({
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
        "Strict-Transport-Security": "max-age=31536000; includeSubDomains"
      });

      const cors = getCORSHeaders(request);

      for (const [key, value] of cors.entries()) {
        headers.set(key, value);
      }

      return new Response(
        JSON.stringify({
          success: false,
          error: message,
          status: safeStatus
        }),
        {
          status: safeStatus,
          headers
        }
      );
    }
  }
};

/* =========================================================
END OF GAEL TECH WORKER
========================================================= */

export {
  worker_default as default
};
