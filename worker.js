// ============================================================
// GAEL TECH API — VERSION 15.0
// PART 1 OF 6
// CONFIGURATION, SECURITY, FIREBASE AND FIRESTORE CORE
// ============================================================

const CONFIG = Object.freeze({
  SERVICE: "GAEL TECH API",
  VERSION: "15.0",

  ADMIN_EMAIL: "gaelmpango080@gmail.com",

  ALLOWED_ORIGIN: "https://gaelpro1.github.io",

  FIREBASE_PROJECT_ID: "gael-tech",
  FIREBASE_AUTH_DOMAIN: "gael-tech.firebaseapp.com",

  REGISTRATION_FEE: 5000,
  MINIMUM_WITHDRAWAL: 10000,

  TASK_REWARD_POINTS: 50,
  DAILY_TASK_LIMIT: 3,

  REFERRAL_COMMISSIONS: [1500, 750, 300],

  MAX_REQUEST_SIZE: 20000,
  MAX_PAGE_SIZE: 500,

  CURRENCY: "FC"
});

// ============================================================
// FIRESTORE COLLECTIONS
// ============================================================

const COLLECTIONS = Object.freeze([
  "users",
  "referralCodes",
  "referrals",
  "referralCommissions",
  "registrationPayments",
  "deposits",
  "withdrawals",
  "transactions",
  "tasks",
  "taskSubmissions",
  "pointsLedger",
  "notifications",
  "adminLogs"
]);

// ============================================================
// RESPONSE HELPERS
// ============================================================

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function success(data = {}, status = 200) {
  return json({
    success: true,
    ...data
  }, status);
}

function failure(message, status = 400, details = null) {
  return json({
    success: false,
    error: message,
    ...(details ? { details } : {})
  }, status);
}

function createError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// ============================================================
// INPUT VALIDATION
// ============================================================

function safeText(value, maxLength = 200) {
  if (typeof value !== "string") return "";

  return value
    .trim()
    .replace(/[<>]/g, "")
    .slice(0, maxLength);
}

function safeId(value) {
  if (typeof value !== "string") return "";

  const id = value.trim();

  if (!/^[A-Za-z0-9_-]{1,150}$/.test(id)) {
    return "";
  }

  return id;
}

function safeNumber(value, min = 0, max = 1000000000) {
  const number = Number(value);

  if (!Number.isFinite(number)) return null;

  if (number < min || number > max) return null;

  return number;
}

function normalizeEmail(value) {
  if (typeof value !== "string") return "";

  const email = value.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return "";
  }

  return email;
}

function normalizePhone(value) {
  if (typeof value !== "string") return "";

  let phone = value.replace(/[^\d+]/g, "");

  if (phone.startsWith("0")) {
    phone = "+243" + phone.slice(1);
  } else if (phone.startsWith("243")) {
    phone = "+" + phone;
  }

  if (!/^\+243\d{9}$/.test(phone)) {
    return "";
  }

  return phone;
}

function generateId() {
  return crypto.randomUUID().replace(/-/g, "");
}

function nowISO() {
  return new Date().toISOString();
}

function validateCollection(collection) {
  if (!COLLECTIONS.includes(collection)) {
    throw createError(400, "Invalid database collection.");
  }

  return collection;
}

// ============================================================
// REQUEST BODY READER
// ============================================================

async function readBody(request) {
  const contentLength = Number(
    request.headers.get("content-length") || 0
  );

  if (contentLength > CONFIG.MAX_REQUEST_SIZE) {
    throw createError(413, "Request body is too large.");
  }

  const text = await request.text();

  if (text.length > CONFIG.MAX_REQUEST_SIZE) {
    throw createError(413, "Request body is too large.");
  }

  if (!text.trim()) {
    return {};
  }

  try {
    const data = JSON.parse(text);

    if (
      typeof data !== "object" ||
      data === null ||
      Array.isArray(data)
    ) {
      throw new Error("Invalid JSON object.");
    }

    return data;
  } catch {
    throw createError(400, "Invalid JSON request body.");
  }
}

// ============================================================
// FIREBASE CONFIGURATION
// ============================================================

function getFirebaseWebApiKey(env) {
  const key = env.FIREBASE_WEB_API_KEY;

  if (!key || typeof key !== "string") {
    throw createError(
      500,
      "Missing FIREBASE_WEB_API_KEY Cloudflare secret."
    );
  }

  return key.trim();
}

function getServiceAccount(env) {
  const raw = env.FIREBASE_SERVICE_ACCOUNT;

  if (!raw || typeof raw !== "string") {
    throw createError(
      500,
      "Missing FIREBASE_SERVICE_ACCOUNT Cloudflare secret."
    );
  }

  let account;

  try {
    account = JSON.parse(raw);
  } catch {
    throw createError(
      500,
      "Invalid Firebase service account JSON."
    );
  }

  if (
    account.project_id !== CONFIG.FIREBASE_PROJECT_ID ||
    !account.client_email ||
    !account.private_key
  ) {
    throw createError(
      500,
      "Firebase service account configuration is invalid."
    );
  }

  return account;
}

// ============================================================
// BASE64 URL ENCODING
// ============================================================

function base64UrlEncode(value) {
  const bytes = new TextEncoder().encode(value);

  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlEncodeBytes(bytes) {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

// ============================================================
// FIREBASE SERVICE ACCOUNT PRIVATE KEY
// ============================================================

function pemToArrayBuffer(pem) {
  const base64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");

  const binary = atob(base64);

  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes.buffer;
}

async function importPrivateKey(privateKey) {
  return crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(privateKey),
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256"
    },
    false,
    ["sign"]
  );
}

// ============================================================
// GOOGLE SERVICE ACCOUNT ACCESS TOKEN
// ============================================================

let googleTokenCache = {
  token: null,
  expiresAt: 0
};

async function getGoogleAccessToken(env) {
  const currentTime = Date.now();

  if (
    googleTokenCache.token &&
    googleTokenCache.expiresAt > currentTime + 60000
  ) {
    return googleTokenCache.token;
  }

  const account = getServiceAccount(env);

  const header = {
    alg: "RS256",
    typ: "JWT"
  };

  const issuedAt = Math.floor(currentTime / 1000);

  const claims = {
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: issuedAt,
    exp: issuedAt + 3600
  };

  const unsignedToken =
    base64UrlEncode(JSON.stringify(header)) +
    "." +
    base64UrlEncode(JSON.stringify(claims));

  const privateKey = await importPrivateKey(
    account.private_key
  );

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(unsignedToken)
  );

  const jwt =
    unsignedToken +
    "." +
    base64UrlEncodeBytes(new Uint8Array(signature));

  const response = await fetch(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        grant_type:
          "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: jwt
      })
    }
  );

  const result = await response.json();

  if (!response.ok || !result.access_token) {
    throw createError(
      502,
      "Unable to authenticate with Google Firestore."
    );
  }

  googleTokenCache = {
    token: result.access_token,
    expiresAt: currentTime + 3500000
  };

  return result.access_token;
}

// ============================================================
// FIRESTORE URL HELPERS
// ============================================================

function firestoreBaseUrl() {
  return (
    "https://firestore.googleapis.com/v1/projects/" +
    CONFIG.FIREBASE_PROJECT_ID +
    "/databases/(default)/documents"
  );
}

function firestoreDocumentUrl(collection, documentId) {
  validateCollection(collection);

  const id = safeId(documentId);

  if (!id) {
    throw createError(400, "Invalid document ID.");
  }

  return (
    firestoreBaseUrl() +
    "/" +
    collection +
    "/" +
    encodeURIComponent(id)
  );
}

// ============================================================
// FIRESTORE REQUEST
// ============================================================

async function firestoreRequest(
  env,
  url,
  options = {}
) {
  const token = await getGoogleAccessToken(env);

  const response = await fetch(url, {
    ...options,

    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const text = await response.text();

  let data = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw createError(404, "Database document not found.");
    }

    if (
      response.status === 409 ||
      response.status === 412
    ) {
      throw createError(
        409,
        "Database conflict. Please retry."
      );
    }

    if (
      response.status === 401 ||
      response.status === 403
    ) {
      throw createError(
        502,
        "Firestore authorization failed."
      );
    }

    throw createError(
      502,
      "Firestore database operation failed."
    );
  }

  return data;
}

// ============================================================
// FIRESTORE VALUE ENCODING
// ============================================================

function encodeFirestoreValue(value) {
  if (value === null) {
    return {
      nullValue: null
    };
  }

  if (typeof value === "boolean") {
    return {
      booleanValue: value
    };
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw createError(400, "Invalid database number.");
    }

    if (Number.isInteger(value)) {
      return {
        integerValue: String(value)
      };
    }

    return {
      doubleValue: value
    };
  }

  if (typeof value === "string") {
    return {
      stringValue: value
    };
  }

  if (Array.isArray(value)) {
    return {
      arrayValue: {
        values: value.map(encodeFirestoreValue)
      }
    };
  }

  if (typeof value === "object") {
    const fields = {};

    for (const [key, item] of Object.entries(value)) {
      fields[key] = encodeFirestoreValue(item);
    }

    return {
      mapValue: {
        fields
      }
    };
  }

  throw createError(400, "Unsupported database value.");
}

// ============================================================
// FIRESTORE VALUE DECODING
// ============================================================

function decodeFirestoreValue(value) {
  if (!value) return null;

  if ("nullValue" in value) return null;

  if ("stringValue" in value) {
    return value.stringValue;
  }

  if ("integerValue" in value) {
    return Number(value.integerValue);
  }

  if ("doubleValue" in value) {
    return Number(value.doubleValue);
  }

  if ("booleanValue" in value) {
    return value.booleanValue;
  }

  if ("timestampValue" in value) {
    return value.timestampValue;
  }

  if ("arrayValue" in value) {
    return (
      value.arrayValue.values || []
    ).map(decodeFirestoreValue);
  }

  if ("mapValue" in value) {
    const result = {};

    for (
      const [key, item] of Object.entries(
        value.mapValue.fields || {}
      )
    ) {
      result[key] = decodeFirestoreValue(item);
    }

    return result;
  }

  return null;
}

// ============================================================
// FIRESTORE DOCUMENT DECODER
// ============================================================

function decodeFirestoreDocument(document) {
  if (!document || !document.fields) {
    return null;
  }

  const result = {};

  for (
    const [key, value] of Object.entries(document.fields)
  ) {
    result[key] = decodeFirestoreValue(value);
  }

  const name = document.name || "";
  const parts = name.split("/");

  result.id = parts[parts.length - 1];

  result._updateTime = document.updateTime || null;
  result._createTime = document.createTime || null;

  return result;
}

// ============================================================
// FIRESTORE DOCUMENT READER
// ============================================================

async function getDocumentOrNull(
  env,
  collection,
  documentId
) {
  try {
    const result = await firestoreRequest(
      env,
      firestoreDocumentUrl(collection, documentId)
    );

    return decodeFirestoreDocument(result);
  } catch (error) {
    if (error.status === 404) {
      return null;
    }

    throw error;
  }
}

async function getDocument(
  env,
  collection,
  documentId
) {
  const document = await getDocumentOrNull(
    env,
    collection,
    documentId
  );

  if (!document) {
    throw createError(404, "Document not found.");
  }

  return document;
}

// ============================================================
// FIRESTORE COLLECTION READER
// ============================================================

async function getCollection(
  env,
  collection,
  limit = CONFIG.MAX_PAGE_SIZE
) {
  validateCollection(collection);

  const maximum = Math.min(
    Math.max(Number(limit) || 1, 1),
    CONFIG.MAX_PAGE_SIZE
  );

  const documents = [];

  let nextPageToken = null;

  do {
    const remaining = maximum - documents.length;

    if (remaining <= 0) break;

    const url = new URL(
      firestoreBaseUrl() + "/" + collection
    );

    url.searchParams.set(
      "pageSize",
      String(Math.min(100, remaining))
    );

    if (nextPageToken) {
      url.searchParams.set(
        "pageToken",
        nextPageToken
      );
    }

    const result = await firestoreRequest(
      env,
      url.toString()
    );

    for (const document of result.documents || []) {
      const decoded = decodeFirestoreDocument(document);

      if (decoded) {
        documents.push(decoded);
      }
    }

    nextPageToken = result.nextPageToken || null;

  } while (
    nextPageToken &&
    documents.length < maximum
  );

  return documents;
}

// ============================================================
// FIRESTORE WRITE BUILDERS
// ============================================================

function makeCreateWrite(collection, documentId, data) {
  validateCollection(collection);

  const id = safeId(documentId);

  if (!id) {
    throw createError(400, "Invalid document ID.");
  }

  const fields = {};

  for (const [key, value] of Object.entries(data)) {
    fields[key] = encodeFirestoreValue(value);
  }

  return {
    update: {
      name:
        "projects/" +
        CONFIG.FIREBASE_PROJECT_ID +
        "/databases/(default)/documents/" +
        collection +
        "/" +
        id,

      fields
    },

    currentDocument: {
      exists: false
    }
  };
}

function makeUpdateWrite(
  collection,
  documentId,
  data,
  updateTime
) {
  validateCollection(collection);

  const id = safeId(documentId);

  if (!id || !updateTime) {
    throw createError(
      400,
      "Invalid update document parameters."
    );
  }

  const fields = {};

  for (const [key, value] of Object.entries(data)) {
    fields[key] = encodeFirestoreValue(value);
  }

  return {
    update: {
      name:
        "projects/" +
        CONFIG.FIREBASE_PROJECT_ID +
        "/databases/(default)/documents/" +
        collection +
        "/" +
        id,

      fields
    },

    updateMask: {
      fieldPaths: Object.keys(data)
    },

    currentDocument: {
      updateTime
    }
  };
}

function makeDeleteWrite(
  collection,
  documentId,
  updateTime
) {
  validateCollection(collection);

  const id = safeId(documentId);

  if (!id || !updateTime) {
    throw createError(
      400,
      "Invalid delete document parameters."
    );
  }

  return {
    delete:
      "projects/" +
      CONFIG.FIREBASE_PROJECT_ID +
      "/databases/(default)/documents/" +
      collection +
      "/" +
      id,

    currentDocument: {
      updateTime
    }
  };
}

// ============================================================
// FIRESTORE ATOMIC COMMIT
// ============================================================

async function commitWrites(env, writes) {
  if (!Array.isArray(writes) || writes.length === 0) {
    throw createError(400, "No database writes supplied.");
  }

  if (writes.length > 450) {
    throw createError(400, "Too many database operations.");
  }

  const url =
    "https://firestore.googleapis.com/v1/projects/" +
    CONFIG.FIREBASE_PROJECT_ID +
    "/databases/(default)/documents:commit";

  return firestoreRequest(env, url, {
    method: "POST",

    body: JSON.stringify({
      writes
    })
  });
}

// ============================================================
// BASIC FIRESTORE CREATE
// ============================================================

async function createDocument(
  env,
  collection,
  documentId,
  data
) {
  const write = makeCreateWrite(
    collection,
    documentId,
    data
  );

  await commitWrites(env, [write]);

  return {
    id: documentId,
    ...data
  };
}

// ============================================================
// BASIC FIRESTORE UPDATE
// ============================================================

async function updateDocument(
  env,
  collection,
  documentId,
  data
) {
  const existing = await getDocument(
    env,
    collection,
    documentId
  );

  const write = makeUpdateWrite(
    collection,
    documentId,
    data,
    existing._updateTime
  );

  await commitWrites(env, [write]);

  return {
    ...existing,
    ...data
  };
}

// ============================================================
// END OF PART 1 OF 6
// NEXT: PART 2 — AUTHENTICATION, MEMBER SECURITY,
// PROFILE ACCESS, REFERRAL LOOKUPS AND SHARED HELPERS.
// ============================================================// ============================================================
// GAEL TECH API — VERSION 15.0
// PART 2 OF 6
// FIREBASE AUTHENTICATION, MEMBER SECURITY,
// PROFILES, REFERRALS AND SHARED HELPERS
// ============================================================

// ============================================================
// VERIFY FIREBASE AUTH TOKEN
// No email verification or phone verification required.
// ============================================================

async function verifyFirebaseToken(token, env) {
  if (!token || typeof token !== "string") {
    throw createError(401, "Authentication token is missing.");
  }

  const apiKey = getFirebaseWebApiKey(env);

  const response = await fetch(
    "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" +
      encodeURIComponent(apiKey),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        idToken: token
      })
    }
  );

  const result = await response.json();

  if (!response.ok || !result.users?.length) {
    throw createError(401, "Invalid or expired login session.");
  }

  const user = result.users[0];

  if (!user.localId || user.disabled === true) {
    throw createError(403, "This account is disabled.");
  }

  return {
    uid: user.localId,
    email: normalizeEmail(user.email || ""),
    phoneNumber: user.phoneNumber || "",
    displayName: user.displayName || "",
    disabled: user.disabled === true
  };
}

// ============================================================
// READ BEARER TOKEN
// ============================================================

function getBearerToken(request) {
  const authorization = request.headers.get("Authorization") || "";

  const match = authorization.match(/^Bearer\s+(.+)$/i);

  return match ? match[1].trim() : "";
}

// ============================================================
// AUTHENTICATE REQUEST
// ============================================================

async function authenticateRequest(request, env) {
  const token = getBearerToken(request);

  if (!token) {
    throw createError(401, "Please sign in first.");
  }

  return verifyFirebaseToken(token, env);
}

// ============================================================
// ADMIN AUTHORIZATION
// ============================================================

async function requireAdmin(authUser, env) {
  if (!authUser || !authUser.uid) {
    throw createError(401, "Administrator authentication required.");
  }

  if (
    normalizeEmail(authUser.email || "") !==
    normalizeEmail(CONFIG.ADMIN_EMAIL)
  ) {
    throw createError(403, "Administrator access denied.");
  }

  const profile = await getDocumentOrNull(
    env,
    "users",
    authUser.uid
  );

  if (
    profile &&
    (
      profile.status === "suspended" ||
      profile.status === "blocked" ||
      profile.disabled === true
    )
  ) {
    throw createError(403, "Administrator account is disabled.");
  }

  return {
    uid: authUser.uid,
    email: authUser.email,
    name: profile?.fullName || "GAEL MPANGO",
    role: "admin"
  };
}

// ============================================================
// GET MEMBER PROFILE
// ============================================================

async function getMemberProfile(env, uid) {
  const safeUid = safeId(uid);

  if (!safeUid) {
    throw createError(400, "Invalid member ID.");
  }

  return getDocumentOrNull(
    env,
    "users",
    safeUid
  );
}

// ============================================================
// CHECK MEMBER ACCESS
// ============================================================

function getMemberAccessStatus(profile) {
  if (!profile) {
    return {
      allowed: false,
      reason: "profile_not_found"
    };
  }

  if (
    profile.status === "suspended" ||
    profile.status === "blocked" ||
    profile.disabled === true
  ) {
    return {
      allowed: false,
      reason: "account_suspended"
    };
  }

  if (profile.paymentStatus !== "approved") {
    return {
      allowed: false,
      reason: "registration_payment_pending"
    };
  }

  if (profile.registrationStatus !== "approved") {
    return {
      allowed: false,
      reason: "registration_pending"
    };
  }

  if (profile.status !== "active") {
    return {
      allowed: false,
      reason: "account_not_active"
    };
  }

  return {
    allowed: true,
    reason: "active"
  };
}

// ============================================================
// REQUIRE ACTIVE MEMBER
// ============================================================

async function requireActiveMember(env, uid) {
  const profile = await getMemberProfile(env, uid);

  if (!profile) {
    throw createError(404, "Member profile not found.");
  }

  const access = getMemberAccessStatus(profile);

  if (!access.allowed) {
    throw createError(
      403,
      "Your account is not active: " + access.reason
    );
  }

  return profile;
}

// ============================================================
// NORMALIZE MEMBER BALANCES
// ============================================================

function normalizeMemberBalances(profile) {
  return {
    cashBalance: safeNumber(
      profile.cashBalance ?? 0,
      0
    ) ?? 0,

    referralBalance: safeNumber(
      profile.referralBalance ?? 0,
      0
    ) ?? 0,

    pointsBalance: safeNumber(
      profile.pointsBalance ?? 0,
      0
    ) ?? 0
  };
}

// ============================================================
// UPDATE MEMBER PROFILE
// ============================================================

async function updateMemberProfile(env, uid, changes) {
  const allowedFields = [
    "fullName",
    "phone",
    "country",
    "city",
    "profileImage"
  ];

  const clean = {};

  for (const field of allowedFields) {
    if (changes[field] !== undefined) {
      clean[field] = changes[field];
    }
  }

  if (Object.keys(clean).length === 0) {
    throw createError(400, "No valid profile changes supplied.");
  }

  const profile = await getMemberProfile(env, uid);

  if (!profile) {
    throw createError(404, "Member profile not found.");
  }

  clean.updatedAt = nowISO();

  const write = makeUpdateWrite(
    "users",
    uid,
    clean,
    profile._updateTime
  );

  await commitWrites(env, [write]);

  return {
    ...profile,
    ...clean
  };
}

// ============================================================
// FIND USER BY REFERRAL CODE
// ============================================================

async function findUserByReferralCode(env, code) {
  const referralCode = safeText(code, 30).toUpperCase();

  if (!referralCode) {
    return null;
  }

  const codeDocument = await getDocumentOrNull(
    env,
    "referralCodes",
    referralCode
  );

  if (!codeDocument || !codeDocument.uid) {
    return null;
  }

  return getMemberProfile(
    env,
    codeDocument.uid
  );
}

// ============================================================
// CHECK REFERRAL CODE
// ============================================================

async function referralCodeExists(env, code) {
  const existing = await getDocumentOrNull(
    env,
    "referralCodes",
    code
  );

  return Boolean(existing);
}

// ============================================================
// PAGINATION HELPER
// ============================================================

function paginate(items, page = 1, pageSize = 20) {
  const safePage = Math.max(
    1,
    Math.floor(Number(page) || 1)
  );

  const safePageSize = Math.min(
    100,
    Math.max(1, Math.floor(Number(pageSize) || 20))
  );

  const total = items.length;

  const start = (safePage - 1) * safePageSize;

  return {
    items: items.slice(start, start + safePageSize),
    pagination: {
      page: safePage,
      pageSize: safePageSize,
      total,
      totalPages: Math.ceil(total / safePageSize)
    }
  };
}

// ============================================================
// TRANSACTION BUILDER
// ============================================================

function buildTransaction({
  uid,
  type,
  amount,
  description,
  referenceId = "",
  status = "completed"
}) {
  const validAmount = safeNumber(
    amount,
    0,
    1000000000
  );

  if (
    !safeId(uid) ||
    !type ||
    validAmount === null
  ) {
    throw createError(400, "Invalid transaction information.");
  }

  return {
    transactionId: generateId(),
    uid,
    type: safeText(type, 50),
    amount: validAmount,
    currency: CONFIG.CURRENCY,
    description: safeText(description || "", 250),
    referenceId: safeText(referenceId, 150),
    status,
    createdAt: nowISO()
  };
}

// ============================================================
// ADMIN ACTIVITY LOG
// ============================================================

async function writeAdminLog(env, admin, data) {
  if (!admin || !admin.uid) {
    throw createError(403, "Administrator authorization required.");
  }

  const logId = generateId();

  const log = {
    logId,
    adminUid: admin.uid,
    adminEmail: admin.email || "",
    action: safeText(data.action || "ADMIN_ACTION", 100),
    targetId: safeText(data.targetId || "", 150),
    details: safeText(data.details || "", 1000),
    createdAt: nowISO()
  };

  await createDocument(
    env,
    "adminLogs",
    logId,
    log
  );

  return log;
}

// ============================================================
// MEMBER NOTIFICATION
// ============================================================

async function createMemberNotification(env, uid, data) {
  const safeUid = safeId(uid);

  if (!safeUid) {
    throw createError(400, "Invalid notification recipient.");
  }

  const notificationId = generateId();

  const notification = {
    notificationId,
    uid: safeUid,
    title: safeText(data.title || "Notification", 120),
    message: safeText(data.message || "", 1000),
    type: safeText(data.type || "general", 50),
    read: false,
    createdAt: data.createdAt || nowISO()
  };

  await createDocument(
    env,
    "notifications",
    notificationId,
    notification
  );

  return notification;
}

// ============================================================
// GET MEMBER NOTIFICATIONS
// ============================================================

async function getMemberNotifications(env, uid) {
  const notifications = await getCollection(
    env,
    "notifications",
    CONFIG.MAX_PAGE_SIZE
  );

  return notifications
    .filter(item =>
      item.uid === uid ||
      item.uid === "all"
    )
    .sort((a, b) =>
      String(b.createdAt || "").localeCompare(
        String(a.createdAt || "")
      )
    );
}

// ============================================================
// GET MEMBER TRANSACTIONS
// ============================================================

async function getMemberTransactions(env, uid) {
  const transactions = await getCollection(
    env,
    "transactions",
    CONFIG.MAX_PAGE_SIZE
  );

  return transactions
    .filter(item => item.uid === uid)
    .sort((a, b) =>
      String(b.createdAt || "").localeCompare(
        String(a.createdAt || "")
      )
    );
}

// ============================================================
// GET MEMBER REFERRAL HISTORY
// ============================================================

async function getMemberReferralHistory(env, uid) {
  const referrals = await getCollection(
    env,
    "referrals",
    CONFIG.MAX_PAGE_SIZE
  );

  return referrals
    .filter(item =>
      item.sponsorUid === uid ||
      item.referrerUid === uid
    )
    .sort((a, b) =>
      String(b.createdAt || "").localeCompare(
        String(a.createdAt || "")
      )
    );
}

// ============================================================
// GET MEMBER TASK HISTORY
// ============================================================

async function getMemberTaskHistory(env, uid) {
  const submissions = await getCollection(
    env,
    "taskSubmissions",
    CONFIG.MAX_PAGE_SIZE
  );

  return submissions
    .filter(item => item.uid === uid)
    .sort((a, b) =>
      String(b.createdAt || "").localeCompare(
        String(a.createdAt || "")
      )
    );
}

// ============================================================
// END OF PART 2 OF 6
// NEXT: PART 3 — MEMBER REGISTRATION, DASHBOARD,
// REGISTRATION PAYMENTS AND MEMBER HISTORY ROUTES.
// ============================================================// ============================================================
// GAEL TECH API — VERSION 15.0
// PART 3 OF 6
// MEMBER REGISTRATION, DASHBOARD AND PAYMENTS
// ============================================================

// ============================================================
// MEMBER REGISTRATION
// ============================================================

async function registerMember(request, env, authUser) {
  const body = await readBody(request);

  const uid = safeId(authUser.uid);
  const email = normalizeEmail(authUser.email || "");
  const fullName = safeText(body.fullName || body.name, 100);
  const phone = normalizePhone(body.phone);
  const country = safeText(body.country || "DR Congo", 60);
  const city = safeText(body.city || "", 80);
  const sponsorCode = safeText(
    body.sponsorCode || body.referralCode,
    30
  ).toUpperCase();

  if (!uid || !email || !fullName || !phone || !sponsorCode) {
    throw createError(400, "Required registration information is missing.");
  }

  const existingUser = await getDocumentOrNull(env, "users", uid);

  if (existingUser) {
    throw createError(409, "This account is already registered.");
  }

  const sponsor = await findUserByReferralCode(env, sponsorCode);

  if (!sponsor || !sponsor.uid || sponsor.uid === uid) {
    throw createError(400, "Invalid sponsor referral code.");
  }

  const referralCode = await generateUniqueReferralCode(env);
  const timestamp = nowISO();

  const profile = {
    uid,
    email,
    fullName,
    phone,
    country,
    city,

    role: "member",
    status: "pending",

    registrationStatus: "pending",
    paymentStatus: "unpaid",

    registrationFee: CONFIG.REGISTRATION_FEE,

    sponsorUid: sponsor.uid,
    sponsorCode,

    referralCode,

    cashBalance: 0,
    referralBalance: 0,
    pointsBalance: 0,

    totalDeposits: 0,
    totalWithdrawals: 0,

    createdAt: timestamp,
    updatedAt: timestamp
  };

  const referralCodeDocument = {
    code: referralCode,
    uid,
    createdAt: timestamp
  };

  await commitWrites(env, [
    makeCreateWrite("users", uid, profile),
    makeCreateWrite("referralCodes", referralCode, referralCodeDocument)
  ]);

  return success({
    message: "Registration completed. Your account is awaiting payment approval.",
    user: profile
  });
}

// ============================================================
// GENERATE UNIQUE REFERRAL CODE
// ============================================================

async function generateUniqueReferralCode(env) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  for (let attempt = 0; attempt < 10; attempt++) {
    let code = "GT";

    for (let i = 0; i < 10; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }

    if (!(await referralCodeExists(env, code))) {
      return code;
    }
  }

  throw createError(500, "Unable to generate a referral code.");
}

// ============================================================
// MEMBER PROFILE RESPONSE
// ============================================================

async function getMemberProfileResponse(env, uid) {
  const profile = await getMemberProfile(env, uid);

  if (!profile) {
    throw createError(404, "Member profile not found.");
  }

  return success({
    profile: {
      uid: profile.uid,
      email: profile.email,
      fullName: profile.fullName || "",
      phone: profile.phone || "",
      country: profile.country || "",
      city: profile.city || "",
      role: profile.role || "member",
      status: profile.status || "pending",
      registrationStatus: profile.registrationStatus || "pending",
      paymentStatus: profile.paymentStatus || "unpaid",
      referralCode: profile.referralCode || "",
      sponsorCode: profile.sponsorCode || "",
      createdAt: profile.createdAt || null
    }
  });
}

// ============================================================
// MEMBER PROFILE UPDATE RESPONSE
// ============================================================

async function updateMemberProfileResponse(request, env, uid) {
  const body = await readBody(request);
  const changes = {};

  if (body.fullName !== undefined) {
    changes.fullName = safeText(body.fullName, 100);

    if (!changes.fullName) {
      throw createError(400, "Invalid full name.");
    }
  }

  if (body.phone !== undefined) {
    changes.phone = normalizePhone(body.phone);

    if (!changes.phone) {
      throw createError(400, "Invalid phone number.");
    }
  }

  if (body.country !== undefined) {
    changes.country = safeText(body.country, 60);
  }

  if (body.city !== undefined) {
    changes.city = safeText(body.city, 80);
  }

  if (body.profileImage !== undefined) {
    changes.profileImage = safeText(body.profileImage, 1000);
  }

  const profile = await updateMemberProfile(env, uid, changes);

  return success({
    message: "Profile updated successfully.",
    profile
  });
}

// ============================================================
// MEMBER DASHBOARD
// ============================================================

async function getMemberDashboard(env, uid) {
  const profile = await getMemberProfile(env, uid);

  if (!profile) {
    throw createError(404, "Member profile not found.");
  }

  const balances = normalizeMemberBalances(profile);
  const access = getMemberAccessStatus(profile);

  const [
    transactions,
    referrals,
    tasks,
    notifications
  ] = await Promise.all([
    getMemberTransactions(env, uid),
    getMemberReferralHistory(env, uid),
    getMemberTaskHistory(env, uid),
    getMemberNotifications(env, uid)
  ]);

  const today = new Date().toISOString().slice(0, 10);

  const tasksToday = tasks.filter(item => {
    const submittedAt = item.createdAt || item.submittedAt || "";
    return submittedAt.slice(0, 10) === today;
  });

  const approvedTasksToday = tasksToday.filter(
    item => item.status === "approved"
  );

  return success({
    access,

    member: {
      uid: profile.uid,
      fullName: profile.fullName || "",
      email: profile.email || "",
      phone: profile.phone || "",
      status: profile.status || "pending",
      registrationStatus: profile.registrationStatus || "pending",
      paymentStatus: profile.paymentStatus || "unpaid",
      referralCode: profile.referralCode || ""
    },

    balances: {
      cashBalance: balances.cashBalance,
      referralBalance: balances.referralBalance,
      pointsBalance: balances.pointsBalance
    },

    statistics: {
      totalTransactions: transactions.length,
      totalReferrals: referrals.length,
      totalTaskSubmissions: tasks.length,
      tasksToday: tasksToday.length,
      approvedTasksToday: approvedTasksToday.length,
      dailyTaskLimit: CONFIG.DAILY_TASK_LIMIT
    },

    recentTransactions: transactions.slice(0, 10),
    recentReferrals: referrals.slice(0, 10),
    recentTasks: tasks.slice(0, 10),
    notifications: notifications.slice(0, 20)
  });
}

// ============================================================
// MEMBER ACCESS RESPONSE
// ============================================================

async function getMemberAccessResponse(env, uid) {
  const profile = await getMemberProfile(env, uid);

  if (!profile) {
    throw createError(404, "Member profile not found.");
  }

  return success({
    access: getMemberAccessStatus(profile),
    status: profile.status || "pending",
    registrationStatus: profile.registrationStatus || "pending",
    paymentStatus: profile.paymentStatus || "unpaid"
  });
}

// ============================================================
// SUBMIT REGISTRATION PAYMENT
// ============================================================

async function submitRegistrationPayment(request, env, uid) {
  const body = await readBody(request);

  const method = safeText(body.method, 40);

  const transactionReference = safeText(
    body.transactionReference || body.reference,
    100
  );

  const allowedMethods = [
    "Airtel Money",
    "M-Pesa",
    "Orange Money",
    "Afrimoney"
  ];

  if (!allowedMethods.includes(method)) {
    throw createError(400, "Unsupported payment method.");
  }

  if (!transactionReference) {
    throw createError(400, "Payment reference is required.");
  }

  const profile = await getMemberProfile(env, uid);

  if (!profile) {
    throw createError(404, "Member profile not found.");
  }

  if (
    profile.paymentStatus === "approved" &&
    profile.registrationStatus === "approved"
  ) {
    throw createError(409, "Registration payment is already approved.");
  }

  const existingPayments = await getCollection(
    env,
    "registrationPayments",
    CONFIG.MAX_PAGE_SIZE
  );

  const duplicate = existingPayments.some(
    payment =>
      payment.transactionReference === transactionReference
  );

  if (duplicate) {
    throw createError(409, "This payment reference has already been submitted.");
  }

  const paymentId = generateId();
  const timestamp = nowISO();

  const payment = {
    paymentId,
    uid,
    fullName: profile.fullName || "",
    email: profile.email || "",
    amount: CONFIG.REGISTRATION_FEE,
    currency: CONFIG.CURRENCY,
    method,
    transactionReference,
    status: "pending",
    createdAt: timestamp,
    updatedAt: timestamp
  };

  await createDocument(
    env,
    "registrationPayments",
    paymentId,
    payment
  );

  await createMemberNotification(env, uid, {
    title: "Registration payment submitted",
    message: "Your payment is awaiting administrator review.",
    type: "registration_payment",
    createdAt: timestamp
  });

  return success({
    message: "Registration payment submitted successfully.",
    payment
  });
}

// ============================================================
// MEMBER REGISTRATION PAYMENT HISTORY
// ============================================================

async function getMemberRegistrationPayments(env, uid) {
  const payments = await getCollection(
    env,
    "registrationPayments",
    CONFIG.MAX_PAGE_SIZE
  );

  return payments
    .filter(payment => payment.uid === uid)
    .sort((a, b) =>
      String(b.createdAt || "").localeCompare(
        String(a.createdAt || "")
      )
    );
}

// ============================================================
// MEMBER NOTIFICATIONS RESPONSE
// ============================================================

async function getMemberNotificationsResponse(env, uid) {
  const notifications = await getMemberNotifications(env, uid);

  return success({
    notifications: notifications.slice(0, 100)
  });
}

// ============================================================
// MEMBER TRANSACTION HISTORY RESPONSE
// ============================================================

async function getMemberTransactionsResponse(env, uid) {
  const transactions = await getMemberTransactions(env, uid);

  return success({
    transactions: transactions.slice(0, 100)
  });
}

// ============================================================
// MEMBER REFERRALS RESPONSE
// ============================================================

async function getMemberReferralsResponse(env, uid) {
  const referrals = await getMemberReferralHistory(env, uid);

  return success({
    referrals: referrals.slice(0, 100)
  });
}

// ============================================================
// MEMBER TASK HISTORY RESPONSE
// ============================================================

async function getMemberTasksResponse(env, uid) {
  const tasks = await getMemberTaskHistory(env, uid);

  return success({
    tasks: tasks.slice(0, 100),
    dailyTaskLimit: CONFIG.DAILY_TASK_LIMIT,
    rewardPerApprovedTask: CONFIG.TASK_REWARD_POINTS
  });
}

// ============================================================
// END OF PART 3 OF 6
// NEXT: PART 4 — DEPOSITS, WITHDRAWALS,
// TASK SUBMISSIONS AND POINTS MANAGEMENT.
// ============================================================// ============================================================
// GAEL TECH API — VERSION 15.0
// PART 4 OF 6
// DEPOSITS, WITHDRAWALS, TASKS AND POINTS
// ============================================================

// ============================================================
// SUBMIT DEPOSIT REQUEST
// ============================================================

async function submitDeposit(request, env, uid) {
  const body = await readBody(request);

  const amount = safeNumber(body.amount, 1, 1000000000);
  const method = safeText(body.method, 40);
  const reference = safeText(
    body.transactionReference || body.reference,
    100
  );

  const allowedMethods = [
    "Airtel Money",
    "M-Pesa",
    "Orange Money",
    "Afrimoney"
  ];

  if (amount === null || !Number.isInteger(amount)) {
    throw createError(400, "Invalid deposit amount.");
  }

  if (!allowedMethods.includes(method)) {
    throw createError(400, "Unsupported deposit method.");
  }

  if (!reference) {
    throw createError(400, "Transaction reference is required.");
  }

  await requireActiveMember(env, uid);

  const deposits = await getCollection(env, "deposits", 500);

  if (deposits.some(item =>
    item.transactionReference === reference
  )) {
    throw createError(409, "This transaction reference already exists.");
  }

  const depositId = generateId();
  const timestamp = nowISO();

  const deposit = {
    depositId,
    uid,
    amount,
    currency: CONFIG.CURRENCY,
    method,
    transactionReference: reference,
    status: "pending",
    createdAt: timestamp,
    updatedAt: timestamp
  };

  await createDocument(env, "deposits", depositId, deposit);

  return success({
    message: "Deposit submitted. Awaiting administrator approval.",
    deposit
  });
}

// ============================================================
// SUBMIT WITHDRAWAL REQUEST
// ============================================================

async function submitWithdrawal(request, env, uid) {
  const body = await readBody(request);

  const amount = safeNumber(
    body.amount,
    CONFIG.MINIMUM_WITHDRAWAL,
    1000000000
  );

  const method = safeText(body.method, 40);
  const phone = normalizePhone(body.phone);
  const accountName = safeText(body.accountName, 100);

  const allowedMethods = [
    "Airtel Money",
    "M-Pesa",
    "Orange Money",
    "Afrimoney"
  ];

  if (amount === null || !Number.isInteger(amount)) {
    throw createError(400, "Invalid withdrawal amount.");
  }

  if (!allowedMethods.includes(method)) {
    throw createError(400, "Unsupported withdrawal method.");
  }

  if (!phone || !accountName) {
    throw createError(400, "Withdrawal account information is incomplete.");
  }

  const profile = await requireActiveMember(env, uid);
  const balances = normalizeMemberBalances(profile);

  if (balances.cashBalance < amount) {
    throw createError(400, "Insufficient wallet balance.");
  }

  const withdrawalId = generateId();
  const timestamp = nowISO();

  const withdrawal = {
    withdrawalId,
    uid,
    amount,
    currency: CONFIG.CURRENCY,
    method,
    phone,
    accountName,
    status: "pending",
    transferReference: "",
    createdAt: timestamp,
    updatedAt: timestamp
  };

  const transaction = buildTransaction({
    uid,
    type: "withdrawal_request",
    amount,
    description: "Withdrawal request submitted.",
    referenceId: withdrawalId,
    status: "pending"
  });

  // Reserve the requested amount immediately.
  // The admin must not deduct it a second time.

  const writes = [
    makeCreateWrite("withdrawals", withdrawalId, withdrawal),
    makeCreateWrite("transactions", transaction.transactionId, transaction),
    makeUpdateWrite(
      "users",
      uid,
      {
        cashBalance: balances.cashBalance - amount,
        updatedAt: timestamp
      },
      profile._updateTime
    )
  ];

  await commitWrites(env, writes);

  return success({
    message: "Withdrawal request submitted.",
    withdrawal
  });
}

// ============================================================
// ADMIN REJECTED WITHDRAWAL REFUND
// ============================================================

async function refundRejectedWithdrawal(
  env,
  withdrawal,
  admin,
  reason
) {
  const profile = await getMemberProfile(
    env,
    withdrawal.uid
  );

  if (!profile) {
    throw createError(404, "Withdrawal member not found.");
  }

  const balances = normalizeMemberBalances(profile);

  const updatedWithdrawal = {
    ...withdrawal,
    status: "rejected",
    rejectionReason: safeText(reason || "", 500),
    reviewedBy: admin.uid,
    reviewedAt: nowISO(),
    updatedAt: nowISO()
  };

  const transaction = buildTransaction({
    uid: withdrawal.uid,
    type: "withdrawal_refund",
    amount: withdrawal.amount,
    description: "Rejected withdrawal refunded.",
    referenceId: withdrawal.withdrawalId
  });

  await commitWrites(env, [
    makeUpdateWrite(
      "withdrawals",
      withdrawal.withdrawalId,
      updatedWithdrawal,
      withdrawal._updateTime
    ),

    makeUpdateWrite(
      "users",
      withdrawal.uid,
      {
        cashBalance: balances.cashBalance + withdrawal.amount,
        updatedAt: nowISO()
      },
      profile._updateTime
    ),

    makeCreateWrite(
      "transactions",
      transaction.transactionId,
      transaction
    )
  ]);

  await createMemberNotification(env, withdrawal.uid, {
    title: "Withdrawal rejected",
    message: "Your withdrawal was rejected and the amount was returned to your wallet.",
    type: "withdrawal"
  });

  return updatedWithdrawal;
}

// ============================================================
// ADMIN MARK WITHDRAWAL AS PAID
// ============================================================

async function markWithdrawalPaid(
  env,
  withdrawal,
  admin,
  transferReference
) {
  const reference = safeText(transferReference, 150);

  if (!reference) {
    throw createError(400, "Transfer reference is required.");
  }

  if (withdrawal.status !== "pending") {
    throw createError(409, "Withdrawal is no longer pending.");
  }

  const updated = {
    ...withdrawal,
    status: "paid",
    transferReference: reference,
    reviewedBy: admin.uid,
    paidAt: nowISO(),
    updatedAt: nowISO()
  };

  await updateDocument(
    env,
    "withdrawals",
    withdrawal.withdrawalId,
    updated
  );

  await createMemberNotification(env, withdrawal.uid, {
    title: "Withdrawal paid",
    message: "Your withdrawal has been marked as paid.",
    type: "withdrawal"
  });

  return updated;
}

// ============================================================
// GET MEMBER DEPOSITS
// ============================================================

async function getMemberDeposits(env, uid) {
  const deposits = await getCollection(env, "deposits", 500);

  return deposits
    .filter(item => item.uid === uid)
    .sort((a, b) =>
      String(b.createdAt || "").localeCompare(
        String(a.createdAt || "")
      )
    );
}

// ============================================================
// GET MEMBER WITHDRAWALS
// ============================================================

async function getMemberWithdrawals(env, uid) {
  const withdrawals = await getCollection(
    env,
    "withdrawals",
    500
  );

  return withdrawals
    .filter(item => item.uid === uid)
    .sort((a, b) =>
      String(b.createdAt || "").localeCompare(
        String(a.createdAt || "")
      )
    );
}

// ============================================================
// SUBMIT TASK
// ============================================================

async function submitTask(request, env, uid) {
  const body = await readBody(request);

  const taskId = safeId(body.taskId);

  if (!taskId) {
    throw createError(400, "Invalid task ID.");
  }

  const profile = await requireActiveMember(env, uid);

  const task = await getDocumentOrNull(
    env,
    "tasks",
    taskId
  );

  if (!task || task.status !== "active") {
    throw createError(404, "Task is unavailable.");
  }

  const submissions = await getCollection(
    env,
    "taskSubmissions",
    500
  );

  const today = new Date().toISOString().slice(0, 10);

  const todaySubmissions = submissions.filter(item =>
    item.uid === uid &&
    String(item.createdAt || "").slice(0, 10) === today
  );

  if (todaySubmissions.length >= CONFIG.DAILY_TASK_LIMIT) {
    throw createError(429, "Daily task submission limit reached.");
  }

  const duplicate = todaySubmissions.some(item =>
    item.taskId === taskId
  );

  if (duplicate) {
    throw createError(409, "You have already submitted this task today.");
  }

  const submissionId = generateId();
  const timestamp = nowISO();

  const submission = {
    submissionId,
    taskId,
    uid,
    taskTitle: safeText(task.title || "Task", 150),
    proof: safeText(body.proof || "", 1000),
    status: "pending",
    rewardPoints: CONFIG.TASK_REWARD_POINTS,
    createdAt: timestamp,
    updatedAt: timestamp
  };

  await createDocument(
    env,
    "taskSubmissions",
    submissionId,
    submission
  );

  return success({
    message: "Task submitted for review.",
    submission
  });
}

// ============================================================
// ADMIN APPROVE TASK
// ============================================================

async function approveTaskSubmission(
  env,
  submissionId,
  admin
) {
  const submission = await getDocument(
    env,
    "taskSubmissions",
    submissionId
  );

  if (submission.status !== "pending") {
    throw createError(409, "Task submission has already been reviewed.");
  }

  const profile = await getMemberProfile(
    env,
    submission.uid
  );

  if (!profile) {
    throw createError(404, "Member not found.");
  }

  const balances = normalizeMemberBalances(profile);
  const points = CONFIG.TASK_REWARD_POINTS;
  const timestamp = nowISO();

  const ledgerId = generateId();

  const ledger = {
    ledgerId,
    uid: submission.uid,
    submissionId,
    points,
    type: "task_reward",
    createdAt: timestamp
  };

  const updatedSubmission = {
    ...submission,
    status: "approved",
    rewardPoints: points,
    reviewedBy: admin.uid,
    reviewedAt: timestamp,
    updatedAt: timestamp
  };

  await commitWrites(env, [
    makeUpdateWrite(
      "taskSubmissions",
      submissionId,
      updatedSubmission,
      submission._updateTime
    ),

    makeUpdateWrite(
      "users",
      submission.uid,
      {
        pointsBalance: balances.pointsBalance + points,
        updatedAt: timestamp
      },
      profile._updateTime
    ),

    makeCreateWrite(
      "pointsLedger",
      ledgerId,
      ledger
    )
  ]);

  await createMemberNotification(env, submission.uid, {
    title: "Task approved",
    message: `${points} entertainment points have been added to your account.`,
    type: "task"
  });

  return success({
    message: "Task approved and points credited.",
    pointsCredited: points
  });
}

// ============================================================
// ADMIN REJECT TASK
// ============================================================

async function rejectTaskSubmission(
  env,
  submissionId,
  admin,
  reason
) {
  const submission = await getDocument(
    env,
    "taskSubmissions",
    submissionId
  );

  if (submission.status !== "pending") {
    throw createError(409, "Task submission has already been reviewed.");
  }

  const updated = {
    ...submission,
    status: "rejected",
    rejectionReason: safeText(reason || "", 500),
    reviewedBy: admin.uid,
    reviewedAt: nowISO(),
    updatedAt: nowISO()
  };

  await updateDocument(
    env,
    "taskSubmissions",
    submissionId,
    updated
  );

  await createMemberNotification(env, submission.uid, {
    title: "Task rejected",
    message: updated.rejectionReason || "Your task submission was rejected.",
    type: "task"
  });

  return success({
    message: "Task submission rejected."
  });
}

// ============================================================
// ADMIN CREATE TASK
// ============================================================

async function createTask(request, env, admin) {
  const body = await readBody(request);

  const title = safeText(body.title, 150);
  const description = safeText(body.description, 1000);
  const category = safeText(body.category || "daily", 50);

  if (!title || !description) {
    throw createError(400, "Task title and description are required.");
  }

  const taskId = generateId();
  const timestamp = nowISO();

  const task = {
    taskId,
    title,
    description,
    category,
    rewardPoints: CONFIG.TASK_REWARD_POINTS,
    status: "active",
    createdBy: admin.uid,
    createdAt: timestamp,
    updatedAt: timestamp
  };

  await createDocument(env, "tasks", taskId, task);

  await writeAdminLog(env, admin, {
    action: "TASK_CREATED",
    targetId: taskId,
    details: title
  });

  return success({
    message: "Task created successfully.",
    task
  });
}

// ============================================================
// ADMIN UPDATE TASK STATUS
// ============================================================

async function updateTaskStatus(
  env,
  taskId,
  status,
  admin
) {
  if (!["active", "inactive"].includes(status)) {
    throw createError(400, "Invalid task status.");
  }

  const task = await getDocument(env, "tasks", taskId);

  const updated = await updateDocument(
    env,
    "tasks",
    taskId,
    {
      status,
      updatedAt: nowISO()
    }
  );

  await writeAdminLog(env, admin, {
    action: "TASK_STATUS_UPDATED",
    targetId: taskId,
    details: status
  });

  return success({
    message: "Task status updated.",
    task: updated
  });
}

// ============================================================
// END OF PART 4 OF 6
// NEXT: PART 5 — ADMIN PANEL, USERS, REGISTRATION
// PAYMENTS, DEPOSITS, WITHDRAWALS AND REFERRALS.
// ============================================================// ============================================================
// GAEL TECH API — VERSION 15.0
// PART 5 OF 6
// ADMIN MANAGEMENT, PAYMENTS, DEPOSITS,
// WITHDRAWALS AND REFERRAL COMMISSIONS
// ============================================================

// ============================================================
// ADMIN OVERVIEW
// ============================================================

async function getAdminOverview(env) {
  const [
    users,
    registrationPayments,
    deposits,
    withdrawals,
    referrals,
    submissions
  ] = await Promise.all([
    getCollection(env, "users", 500),
    getCollection(env, "registrationPayments", 500),
    getCollection(env, "deposits", 500),
    getCollection(env, "withdrawals", 500),
    getCollection(env, "referrals", 500),
    getCollection(env, "taskSubmissions", 500)
  ]);

  const sum = (items, field, status) =>
    items
      .filter(item => !status || item.status === status)
      .reduce((total, item) => total + (Number(item[field]) || 0), 0);

  return success({
    statistics: {
      totalUsers: users.length,
      activeUsers: users.filter(x => x.status === "active").length,
      pendingUsers: users.filter(x => x.status === "pending").length,
      suspendedUsers: users.filter(
        x => x.status === "suspended" || x.status === "blocked"
      ).length,

      totalRegistrationPayments: registrationPayments.length,
      pendingRegistrationPayments: registrationPayments.filter(
        x => x.status === "pending"
      ).length,

      totalDeposits: deposits.length,
      pendingDeposits: deposits.filter(
        x => x.status === "pending"
      ).length,
      approvedDepositAmount: sum(deposits, "amount", "approved"),

      totalWithdrawals: withdrawals.length,
      pendingWithdrawals: withdrawals.filter(
        x => x.status === "pending"
      ).length,
      paidWithdrawals: sum(withdrawals, "amount", "paid"),

      totalReferrals: referrals.length,

      pendingTaskSubmissions: submissions.filter(
        x => x.status === "pending"
      ).length
    },

    recentUsers: users
      .sort((a, b) =>
        String(b.createdAt || "").localeCompare(
          String(a.createdAt || "")
        )
      )
      .slice(0, 10)
  });
}

// ============================================================
// ADMIN LIST COLLECTION
// ============================================================

async function adminListCollection(env, collection, page, pageSize) {
  validateCollection(collection);

  const items = await getCollection(
    env,
    collection,
    CONFIG.MAX_PAGE_SIZE
  );

  items.sort((a, b) =>
    String(b.createdAt || "").localeCompare(
      String(a.createdAt || "")
    )
  );

  return success(paginate(items, page, pageSize));
}

// ============================================================
// ADMIN LIST USERS
// ============================================================

async function adminListUsers(env, page, pageSize) {
  const users = await getCollection(env, "users", 500);

  users.sort((a, b) =>
    String(b.createdAt || "").localeCompare(
      String(a.createdAt || "")
    )
  );

  return success(paginate(users, page, pageSize));
}

// ============================================================
// ADMIN UPDATE USER STATUS
// ============================================================

async function adminUpdateUserStatus(
  env,
  uid,
  status,
  admin
) {
  const allowedStatuses = [
    "active",
    "pending",
    "suspended",
    "blocked"
  ];

  if (!allowedStatuses.includes(status)) {
    throw createError(400, "Invalid account status.");
  }

  if (uid === admin.uid) {
    throw createError(403, "You cannot change your own administrator status.");
  }

  const profile = await getMemberProfile(env, uid);

  if (!profile) {
    throw createError(404, "User not found.");
  }

  const updated = await updateDocument(
    env,
    "users",
    uid,
    {
      status,
      updatedAt: nowISO()
    }
  );

  await writeAdminLog(env, admin, {
    action: "USER_STATUS_UPDATED",
    targetId: uid,
    details: status
  });

  await createMemberNotification(env, uid, {
    title: "Account status updated",
    message: "Your account status is now: " + status,
    type: "account"
  });

  return success({
    message: "User status updated.",
    user: updated
  });
}

// ============================================================
// APPROVE REGISTRATION PAYMENT
// ============================================================

async function approveRegistrationPayment(
  env,
  paymentId,
  admin
) {
  const payment = await getDocument(
    env,
    "registrationPayments",
    paymentId
  );

  if (payment.status !== "pending") {
    throw createError(409, "Registration payment has already been reviewed.");
  }

  const profile = await getMemberProfile(env, payment.uid);

  if (!profile) {
    throw createError(404, "Member profile not found.");
  }

  if (
    profile.paymentStatus === "approved" &&
    profile.registrationStatus === "approved"
  ) {
    throw createError(409, "Registration is already approved.");
  }

  if (Number(payment.amount) !== CONFIG.REGISTRATION_FEE) {
    throw createError(400, "Incorrect registration payment amount.");
  }

  const timestamp = nowISO();

  const updatedPayment = {
    ...payment,
    status: "approved",
    reviewedBy: admin.uid,
    reviewedAt: timestamp,
    updatedAt: timestamp
  };

  const updatedProfile = {
    paymentStatus: "approved",
    registrationStatus: "approved",
    status: "active",
    activatedAt: timestamp,
    updatedAt: timestamp
  };

  const transaction = buildTransaction({
    uid: payment.uid,
    type: "registration_payment",
    amount: payment.amount,
    description: "Registration payment approved.",
    referenceId: paymentId
  });

  const referralWrites = await buildReferralCommissionWrites(
    env,
    profile,
    admin,
    paymentId,
    timestamp
  );

  await commitWrites(env, [
    makeUpdateWrite(
      "registrationPayments",
      paymentId,
      updatedPayment,
      payment._updateTime
    ),

    makeUpdateWrite(
      "users",
      payment.uid,
      updatedProfile,
      profile._updateTime
    ),

    makeCreateWrite(
      "transactions",
      transaction.transactionId,
      transaction
    ),

    ...referralWrites
  ]);

  await createMemberNotification(env, payment.uid, {
    title: "Registration approved",
    message: "Your registration payment has been approved. Your account is active.",
    type: "registration"
  });

  await writeAdminLog(env, admin, {
    action: "REGISTRATION_PAYMENT_APPROVED",
    targetId: paymentId,
    details: "Registration approved for " + payment.uid
  });

  return success({
    message: "Registration payment approved.",
    uid: payment.uid
  });
}

// ============================================================
// REJECT REGISTRATION PAYMENT
// ============================================================

async function rejectRegistrationPayment(
  env,
  paymentId,
  admin,
  reason
) {
  const payment = await getDocument(
    env,
    "registrationPayments",
    paymentId
  );

  if (payment.status !== "pending") {
    throw createError(409, "Registration payment has already been reviewed.");
  }

  const updated = {
    ...payment,
    status: "rejected",
    rejectionReason: safeText(reason || "", 500),
    reviewedBy: admin.uid,
    reviewedAt: nowISO(),
    updatedAt: nowISO()
  };

  await updateDocument(
    env,
    "registrationPayments",
    paymentId,
    updated
  );

  await createMemberNotification(env, payment.uid, {
    title: "Registration payment rejected",
    message: updated.rejectionReason || "Your registration payment was rejected.",
    type: "registration"
  });

  await writeAdminLog(env, admin, {
    action: "REGISTRATION_PAYMENT_REJECTED",
    targetId: paymentId,
    details: updated.rejectionReason
  });

  return success({
    message: "Registration payment rejected."
  });
}

// ============================================================
// BUILD REFERRAL COMMISSION WRITES
// ============================================================

async function buildReferralCommissionWrites(
  env,
  newMember,
  admin,
  paymentId,
  timestamp
) {
  const writes = [];

  let sponsorUid = newMember.sponsorUid;

  for (let level = 1; level <= 3; level++) {
    if (!sponsorUid) break;

    const sponsor = await getMemberProfile(env, sponsorUid);

    if (!sponsor) break;

    const amount = CONFIG.REFERRAL_COMMISSIONS[level - 1];

    const commissionId =
      "REG_" + paymentId + "_L" + level;

    const existing = await getDocumentOrNull(
      env,
      "referralCommissions",
      commissionId
    );

    if (existing) {
      throw createError(409, "Referral commission already exists.");
    }

    const referral = {
      referralId: commissionId,
      uid: sponsor.uid,
      sponsorUid: sponsor.uid,
      referredUid: newMember.uid,
      level,
      amount,
      currency: CONFIG.CURRENCY,
      paymentId,
      status: "approved",
      createdAt: timestamp
    };

    const transaction = buildTransaction({
      uid: sponsor.uid,
      type: "referral_commission",
      amount,
      description: "Level " + level + " referral commission.",
      referenceId: commissionId
    });

    const balances = normalizeMemberBalances(sponsor);

    writes.push(
      makeCreateWrite(
        "referralCommissions",
        commissionId,
        referral
      ),

      makeCreateWrite(
        "referrals",
        commissionId,
        referral
      ),

      makeCreateWrite(
        "transactions",
        transaction.transactionId,
        transaction
      ),

      makeUpdateWrite(
        "users",
        sponsor.uid,
        {
          referralBalance: balances.referralBalance + amount,
          cashBalance: balances.cashBalance + amount,
          updatedAt: timestamp
        },
        sponsor._updateTime
      )
    );

    sponsorUid = sponsor.sponsorUid || "";
  }

  return writes;
}

// ============================================================
// APPROVE DEPOSIT
// ============================================================

async function approveDeposit(env, depositId, admin) {
  const deposit = await getDocument(
    env,
    "deposits",
    depositId
  );

  if (deposit.status !== "pending") {
    throw createError(409, "Deposit has already been reviewed.");
  }

  const profile = await getMemberProfile(env, deposit.uid);

  if (!profile) {
    throw createError(404, "Deposit member not found.");
  }

  const amount = safeNumber(deposit.amount, 1);

  if (amount === null || !Number.isInteger(amount)) {
    throw createError(400, "Invalid deposit amount.");
  }

  const balances = normalizeMemberBalances(profile);
  const timestamp = nowISO();

  const updatedDeposit = {
    ...deposit,
    status: "approved",
    reviewedBy: admin.uid,
    reviewedAt: timestamp,
    updatedAt: timestamp
  };

  const transaction = buildTransaction({
    uid: deposit.uid,
    type: "deposit",
    amount,
    description: "Deposit approved.",
    referenceId: depositId
  });

  await commitWrites(env, [
    makeUpdateWrite(
      "deposits",
      depositId,
      updatedDeposit,
      deposit._updateTime
    ),

    makeUpdateWrite(
      "users",
      deposit.uid,
      {
        cashBalance: balances.cashBalance + amount,
        totalDeposits: (Number(profile.totalDeposits) || 0) + amount,
        updatedAt: timestamp
      },
      profile._updateTime
    ),

    makeCreateWrite(
      "transactions",
      transaction.transactionId,
      transaction
    )
  ]);

  await createMemberNotification(env, deposit.uid, {
    title: "Deposit approved",
    message: amount + " FC has been added to your wallet.",
    type: "deposit"
  });

  await writeAdminLog(env, admin, {
    action: "DEPOSIT_APPROVED",
    targetId: depositId,
    details: amount + " FC"
  });

  return success({
    message: "Deposit approved.",
    amount
  });
}

// ============================================================
// REJECT DEPOSIT
// ============================================================

async function rejectDeposit(
  env,
  depositId,
  admin,
  reason
) {
  const deposit = await getDocument(
    env,
    "deposits",
    depositId
  );

  if (deposit.status !== "pending") {
    throw createError(409, "Deposit has already been reviewed.");
  }

  const updated = {
    ...deposit,
    status: "rejected",
    rejectionReason: safeText(reason || "", 500),
    reviewedBy: admin.uid,
    reviewedAt: nowISO(),
    updatedAt: nowISO()
  };

  await updateDocument(
    env,
    "deposits",
    depositId,
    updated
  );

  await createMemberNotification(env, deposit.uid, {
    title: "Deposit rejected",
    message: updated.rejectionReason || "Your deposit was rejected.",
    type: "deposit"
  });

  await writeAdminLog(env, admin, {
    action: "DEPOSIT_REJECTED",
    targetId: depositId,
    details: updated.rejectionReason
  });

  return success({
    message: "Deposit rejected."
  });
}

// ============================================================
// APPROVE WITHDRAWAL
// Approval authorizes payment; it does not prove transfer.
// ============================================================

async function approveWithdrawal(env, withdrawalId, admin) {
  const withdrawal = await getDocument(
    env,
    "withdrawals",
    withdrawalId
  );

  if (withdrawal.status !== "pending") {
    throw createError(409, "Withdrawal has already been reviewed.");
  }

  const updated = {
    ...withdrawal,
    status: "approved",
    reviewedBy: admin.uid,
    reviewedAt: nowISO(),
    updatedAt: nowISO()
  };

  await updateDocument(
    env,
    "withdrawals",
    withdrawalId,
    updated
  );

  await createMemberNotification(env, withdrawal.uid, {
    title: "Withdrawal approved",
    message: "Your withdrawal has been approved for manual payment.",
    type: "withdrawal"
  });

  await writeAdminLog(env, admin, {
    action: "WITHDRAWAL_APPROVED",
    targetId: withdrawalId,
    details: withdrawal.amount + " FC"
  });

  return success({
    message: "Withdrawal approved for manual payment.",
    withdrawal: updated
  });
}

// ============================================================
// REJECT WITHDRAWAL
// ============================================================

async function adminRejectWithdrawal(
  env,
  withdrawalId,
  admin,
  reason
) {
  const withdrawal = await getDocument(
    env,
    "withdrawals",
    withdrawalId
  );

  if (withdrawal.status !== "pending") {
    throw createError(409, "Withdrawal has already been reviewed.");
  }

  const updated = await refundRejectedWithdrawal(
    env,
    withdrawal,
    admin,
    reason
  );

  await writeAdminLog(env, admin, {
    action: "WITHDRAWAL_REJECTED",
    targetId: withdrawalId,
    details: safeText(reason || "", 500)
  });

  return success({
    message: "Withdrawal rejected and balance refunded.",
    withdrawal: updated
  });
}

// ============================================================
// MARK APPROVED WITHDRAWAL AS PAID
// ============================================================

async function adminMarkWithdrawalPaid(
  request,
  env,
  withdrawalId,
  admin
) {
  const body = await readBody(request);

  const withdrawal = await getDocument(
    env,
    "withdrawals",
    withdrawalId
  );

  if (withdrawal.status !== "approved") {
    throw createError(409, "Only approved withdrawals can be marked paid.");
  }

  const reference = safeText(body.transferReference, 150);

  if (!reference) {
    throw createError(400, "Transfer reference is required.");
  }

  const updated = {
    ...withdrawal,
    status: "paid",
    transferReference: reference,
    paidAt: nowISO(),
    updatedAt: nowISO(),
    paidBy: admin.uid
  };

  await updateDocument(
    env,
    "withdrawals",
    withdrawalId,
    updated
  );

  await createMemberNotification(env, withdrawal.uid, {
    title: "Withdrawal completed",
    message: "Your withdrawal has been marked as paid.",
    type: "withdrawal"
  });

  await writeAdminLog(env, admin, {
    action: "WITHDRAWAL_PAID",
    targetId: withdrawalId,
    details: reference
  });

  return success({
    message: "Withdrawal marked as paid.",
    withdrawal: updated
  });
}

// ============================================================
// ADMIN NOTIFICATION
// ============================================================

async function adminSendNotification(request, env, admin) {
  const body = await readBody(request);

  const title = safeText(body.title, 120);
  const message = safeText(body.message, 1000);
  const targetUid = safeText(body.uid || "all", 150);

  if (!title || !message) {
    throw createError(400, "Notification title and message are required.");
  }

  if (targetUid !== "all" && !safeId(targetUid)) {
    throw createError(400, "Invalid notification recipient.");
  }

  const notificationId = generateId();

  const notification = {
    notificationId,
    uid: targetUid,
    title,
    message,
    type: "admin",
    read: false,
    createdAt: nowISO(),
    createdBy: admin.uid
  };

  await createDocument(
    env,
    "notifications",
    notificationId,
    notification
  );

  await writeAdminLog(env, admin, {
    action: "NOTIFICATION_SENT",
    targetId: notificationId,
    details: title
  });

  return success({
    message: "Notification created.",
    notification
  });
}

// ============================================================
// END OF PART 5 OF 6
// NEXT: PART 6 — FINAL ROUTER, CORS, HEALTH CHECK,
// ERROR HANDLING AND CLOUDFLARE WORKER EXPORT.
// ============================================================// ============================================================
// GAEL TECH API — VERSION 15.0
// PART 6 OF 6
// FINAL ROUTER, CORS, HEALTH CHECK AND WORKER EXPORT
// ============================================================

// ============================================================
// CORS
// ============================================================

function getCorsHeaders(request) {
  const origin = request.headers.get("Origin") || "";

  const allowedOrigin =
    origin === CONFIG.ALLOWED_ORIGIN
      ? origin
      : "";

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods":
      "GET, POST, PATCH, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

// ============================================================
// RESPONSE WITH CORS
// ============================================================

function withCors(response, request) {
  const headers = new Headers(response.headers);

  const cors = getCorsHeaders(request);

  for (const [key, value] of Object.entries(cors)) {
    headers.set(key, value);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

// ============================================================
// ROUTE HELPERS
// ============================================================

function getQueryNumber(url, key, fallback, minimum, maximum) {
  const value = Number(url.searchParams.get(key));

  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(
    maximum,
    Math.max(minimum, Math.floor(value))
  );
}

function routeId(path, prefix) {
  if (!path.startsWith(prefix)) {
    return "";
  }

  const id = decodeURIComponent(path.slice(prefix.length));

  return safeId(id);
}

async function getAdminTasks(env) {
  const tasks = await getCollection(env, "tasks", 500);

  tasks.sort((a, b) =>
    String(b.createdAt || "").localeCompare(
      String(a.createdAt || "")
    )
  );

  return success({ tasks });
}

async function getAdminTaskSubmissions(env) {
  const submissions = await getCollection(
    env,
    "taskSubmissions",
    500
  );

  submissions.sort((a, b) =>
    String(b.createdAt || "").localeCompare(
      String(a.createdAt || "")
    )
  );

  return success({ submissions });
}

// ============================================================
// PUBLIC HEALTH CHECK
// ============================================================

function healthCheck() {
  return success({
    service: CONFIG.SERVICE,
    version: CONFIG.VERSION,
    status: "online",

    verificationRequired: false,

    features: [
      "firebase-authentication",
      "no-email-verification",
      "no-phone-verification",
      "member-registration",
      "member-profile",
      "member-dashboard",
      "registration-payments",
      "manual-registration-approval",
      "referral-commissions",
      "deposit-requests",
      "deposit-review",
      "withdrawal-requests",
      "withdrawal-review",
      "task-submissions",
      "task-review",
      "points-ledger",
      "admin-overview",
      "admin-user-management",
      "admin-task-management",
      "admin-notifications",
      "admin-activity-logs"
    ]
  });
}

// ============================================================
// MEMBER ROUTER
// ============================================================

async function handleMemberRoute(
  request,
  env,
  authUser,
  url,
  path,
  method
) {
  const uid = authUser.uid;

  // REGISTER MEMBER

  if (path === "/api/member/register" && method === "POST") {
    return registerMember(request, env, authUser);
  }

  // MEMBER PROFILE

  if (path === "/api/member/profile" && method === "GET") {
    return getMemberProfileResponse(env, uid);
  }

  if (path === "/api/member/profile" && method === "PATCH") {
    return updateMemberProfileResponse(request, env, uid);
  }

  // DASHBOARD

  if (path === "/api/member/dashboard" && method === "GET") {
    return getMemberDashboard(env, uid);
  }

  // ACCESS STATUS

  if (path === "/api/member/access" && method === "GET") {
    return getMemberAccessResponse(env, uid);
  }

  // REGISTRATION PAYMENT

  if (
    path === "/api/member/registration-payment" &&
    method === "POST"
  ) {
    return submitRegistrationPayment(request, env, uid);
  }

  if (
    path === "/api/member/registration-payments" &&
    method === "GET"
  ) {
    const payments = await getMemberRegistrationPayments(env, uid);

    return success({ payments });
  }

  // DEPOSITS

  if (path === "/api/member/deposits" && method === "POST") {
    return submitDeposit(request, env, uid);
  }

  if (path === "/api/member/deposits" && method === "GET") {
    const deposits = await getMemberDeposits(env, uid);

    return success({ deposits });
  }

  // WITHDRAWALS

  if (path === "/api/member/withdrawals" && method === "POST") {
    return submitWithdrawal(request, env, uid);
  }

  if (path === "/api/member/withdrawals" && method === "GET") {
    const withdrawals = await getMemberWithdrawals(env, uid);

    return success({ withdrawals });
  }

  // TASKS

  if (path === "/api/member/tasks" && method === "GET") {
    await requireActiveMember(env, uid);

    const tasks = await getCollection(env, "tasks", 500);

    return success({
      tasks: tasks.filter(task => task.status === "active")
    });
  }

  if (
    path === "/api/member/tasks/submit" &&
    method === "POST"
  ) {
    return submitTask(request, env, uid);
  }

  if (
    path === "/api/member/task-history" &&
    method === "GET"
  ) {
    return getMemberTasksResponse(env, uid);
  }

  // REFERRALS

  if (path === "/api/member/referrals" && method === "GET") {
    return getMemberReferralsResponse(env, uid);
  }

  // TRANSACTIONS

  if (
    path === "/api/member/transactions" &&
    method === "GET"
  ) {
    return getMemberTransactionsResponse(env, uid);
  }

  // NOTIFICATIONS

  if (
    path === "/api/member/notifications" &&
    method === "GET"
  ) {
    return getMemberNotificationsResponse(env, uid);
  }

  // UNKNOWN MEMBER ROUTE

  return failure("Member endpoint not found.", 404);
}

// ============================================================
// ADMIN ROUTER
// ============================================================

async function handleAdminRoute(
  request,
  env,
  admin,
  url,
  path,
  method
) {
  // OVERVIEW

  if (path === "/api/admin/overview" && method === "GET") {
    return getAdminOverview(env);
  }

  // USERS

  if (path === "/api/admin/users" && method === "GET") {
    const page = getQueryNumber(url, "page", 1, 1, 100000);
    const pageSize = getQueryNumber(url, "limit", 20, 1, 100);

    return adminListUsers(env, page, pageSize);
  }

  const userStatusPrefix = "/api/admin/users/";

  if (
    path.startsWith(userStatusPrefix) &&
    path.endsWith("/status") &&
    method === "PATCH"
  ) {
    const uid = safeId(
      path.slice(
        userStatusPrefix.length,
        -"/status".length
      )
    );

    if (!uid) {
      throw createError(400, "Invalid user ID.");
    }

    const body = await readBody(request);

    return adminUpdateUserStatus(
      env,
      uid,
      safeText(body.status, 30),
      admin
    );
  }

  // REGISTRATION PAYMENTS

  if (
    path === "/api/admin/registration-payments" &&
    method === "GET"
  ) {
    return adminListCollection(
      env,
      "registrationPayments",
      getQueryNumber(url, "page", 1, 1, 100000),
      getQueryNumber(url, "limit", 20, 1, 100)
    );
  }

  const registrationApprovalPrefix =
    "/api/admin/registration-payments/";

  if (
    path.startsWith(registrationApprovalPrefix) &&
    path.endsWith("/approve") &&
    method === "POST"
  ) {
    const paymentId = safeId(
      path.slice(
        registrationApprovalPrefix.length,
        -"/approve".length
      )
    );

    if (!paymentId) {
      throw createError(400, "Invalid payment ID.");
    }

    return approveRegistrationPayment(env, paymentId, admin);
  }

  if (
    path.startsWith(registrationApprovalPrefix) &&
    path.endsWith("/reject") &&
    method === "POST"
  ) {
    const paymentId = safeId(
      path.slice(
        registrationApprovalPrefix.length,
        -"/reject".length
      )
    );

    if (!paymentId) {
      throw createError(400, "Invalid payment ID.");
    }

    const body = await readBody(request);

    return rejectRegistrationPayment(
      env,
      paymentId,
      admin,
      body.reason
    );
  }

  // DEPOSITS

  if (path === "/api/admin/deposits" && method === "GET") {
    return adminListCollection(
      env,
      "deposits",
      getQueryNumber(url, "page", 1, 1, 100000),
      getQueryNumber(url, "limit", 20, 1, 100)
    );
  }

  const depositPrefix = "/api/admin/deposits/";

  if (
    path.startsWith(depositPrefix) &&
    path.endsWith("/approve") &&
    method === "POST"
  ) {
    const depositId = safeId(
      path.slice(
        depositPrefix.length,
        -"/approve".length
      )
    );

    if (!depositId) {
      throw createError(400, "Invalid deposit ID.");
    }

    return approveDeposit(env, depositId, admin);
  }

  if (
    path.startsWith(depositPrefix) &&
    path.endsWith("/reject") &&
    method === "POST"
  ) {
    const depositId = safeId(
      path.slice(
        depositPrefix.length,
        -"/reject".length
      )
    );

    if (!depositId) {
      throw createError(400, "Invalid deposit ID.");
    }

    const body = await readBody(request);

    return rejectDeposit(
      env,
      depositId,
      admin,
      body.reason
    );
  }

  // WITHDRAWALS

  if (path === "/api/admin/withdrawals" && method === "GET") {
    return adminListCollection(
      env,
      "withdrawals",
      getQueryNumber(url, "page", 1, 1, 100000),
      getQueryNumber(url, "limit", 20, 1, 100)
    );
  }

  const withdrawalPrefix = "/api/admin/withdrawals/";

  if (
    path.startsWith(withdrawalPrefix) &&
    path.endsWith("/approve") &&
    method === "POST"
  ) {
    const withdrawalId = safeId(
      path.slice(
        withdrawalPrefix.length,
        -"/approve".length
      )
    );

    if (!withdrawalId) {
      throw createError(400, "Invalid withdrawal ID.");
    }

    return approveWithdrawal(env, withdrawalId, admin);
  }

  if (
    path.startsWith(withdrawalPrefix) &&
    path.endsWith("/reject") &&
    method === "POST"
  ) {
    const withdrawalId = safeId(
      path.slice(
        withdrawalPrefix.length,
        -"/reject".length
      )
    );

    if (!withdrawalId) {
      throw createError(400, "Invalid withdrawal ID.");
    }

    const body = await readBody(request);

    return adminRejectWithdrawal(
      env,
      withdrawalId,
      admin,
      body.reason
    );
  }

  if (
    path.startsWith(withdrawalPrefix) &&
    path.endsWith("/paid") &&
    method === "POST"
  ) {
    const withdrawalId = safeId(
      path.slice(
        withdrawalPrefix.length,
        -"/paid".length
      )
    );

    if (!withdrawalId) {
      throw createError(400, "Invalid withdrawal ID.");
    }

    return adminMarkWithdrawalPaid(
      request,
      env,
      withdrawalId,
      admin
    );
  }

  // REFERRALS

  if (path === "/api/admin/referrals" && method === "GET") {
    return adminListCollection(
      env,
      "referrals",
      getQueryNumber(url, "page", 1, 1, 100000),
      getQueryNumber(url, "limit", 20, 1, 100)
    );
  }

  if (
    path === "/api/admin/referral-commissions" &&
    method === "GET"
  ) {
    return adminListCollection(
      env,
      "referralCommissions",
      getQueryNumber(url, "page", 1, 1, 100000),
      getQueryNumber(url, "limit", 20, 1, 100)
    );
  }

  // TASK MANAGEMENT

  if (path === "/api/admin/tasks" && method === "GET") {
    return getAdminTasks(env);
  }

  if (path === "/api/admin/tasks" && method === "POST") {
    return createTask(request, env, admin);
  }

  const taskStatusPrefix = "/api/admin/tasks/";

  if (
    path.startsWith(taskStatusPrefix) &&
    path.endsWith("/status") &&
    method === "PATCH"
  ) {
    const taskId = safeId(
      path.slice(
        taskStatusPrefix.length,
        -"/status".length
      )
    );

    if (!taskId) {
      throw createError(400, "Invalid task ID.");
    }

    const body = await readBody(request);

    return updateTaskStatus(
      env,
      taskId,
      safeText(body.status, 30),
      admin
    );
  }

  // TASK SUBMISSIONS

  if (
    path === "/api/admin/task-submissions" &&
    method === "GET"
  ) {
    return getAdminTaskSubmissions(env);
  }

  const submissionPrefix = "/api/admin/task-submissions/";

  if (
    path.startsWith(submissionPrefix) &&
    path.endsWith("/approve") &&
    method === "POST"
  ) {
    const submissionId = safeId(
      path.slice(
        submissionPrefix.length,
        -"/approve".length
      )
    );

    if (!submissionId) {
      throw createError(400, "Invalid submission ID.");
    }

    return approveTaskSubmission(
      env,
      submissionId,
      admin
    );
  }

  if (
    path.startsWith(submissionPrefix) &&
    path.endsWith("/reject") &&
    method === "POST"
  ) {
    const submissionId = safeId(
      path.slice(
        submissionPrefix.length,
        -"/reject".length
      )
    );

    if (!submissionId) {
      throw createError(400, "Invalid submission ID.");
    }

    const body = await readBody(request);

    return rejectTaskSubmission(
      env,
      submissionId,
      admin,
      body.reason
    );
  }

  // NOTIFICATIONS

  if (
    path === "/api/admin/notifications" &&
    method === "POST"
  ) {
    return adminSendNotification(request, env, admin);
  }

  if (
    path === "/api/admin/notifications" &&
    method === "GET"
  ) {
    return adminListCollection(
      env,
      "notifications",
      getQueryNumber(url, "page", 1, 1, 100000),
      getQueryNumber(url, "limit", 20, 1, 100)
    );
  }

  // ACTIVITY LOGS

  if (
    path === "/api/admin/logs" &&
    method === "GET"
  ) {
    return adminListCollection(
      env,
      "adminLogs",
      getQueryNumber(url, "page", 1, 1, 100000),
      getQueryNumber(url, "limit", 20, 1, 100)
    );
  }

  // UNKNOWN ADMIN ROUTE

  return failure("Administrator endpoint not found.", 404);
}

// ============================================================
// MAIN REQUEST HANDLER
// ============================================================

async function handleRequest(request, env) {
  const method = request.method.toUpperCase();

  // CORS PREFLIGHT

  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: getCorsHeaders(request)
    });
  }

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";

  // HEALTH CHECK

  if (path === "/health" && method === "GET") {
    return healthCheck();
  }

  // ROOT

  if (path === "/" && method === "GET") {
    return success({
      service: CONFIG.SERVICE,
      version: CONFIG.VERSION,
      status: "online",
      health: "/health"
    });
  }

  // ONLY ACCEPT API ROUTES BELOW THIS POINT

  if (!path.startsWith("/api/")) {
    return failure("Endpoint not found.", 404);
  }

  // AUTHENTICATION

  const authUser = await authenticateRequest(request, env);

  // ADMIN ROUTES

  if (path.startsWith("/api/admin/")) {
    const admin = await requireAdmin(authUser, env);

    return handleAdminRoute(
      request,
      env,
      admin,
      url,
      path,
      method
    );
  }

  // MEMBER ROUTES

  if (path.startsWith("/api/member/")) {
    return handleMemberRoute(
      request,
      env,
      authUser,
      url,
      path,
      method
    );
  }

  return failure("API route not found.", 404);
}

// ============================================================
// CLOUDFLARE WORKER EXPORT
// ============================================================

export default {
  async fetch(request, env, ctx) {
    try {
      const response = await handleRequest(request, env);

      return withCors(response, request);

    } catch (error) {
      const status =
        Number.isInteger(error.status)
          ? error.status
          : 500;

      // Do not expose internal database or credential details.
      const message =
        status >= 500
          ? "Internal server error. Please try again later."
          : error.message || "Request failed.";

      const response = failure(message, status);

      return withCors(response, request);
    }
  }
};

// ============================================================
// END OF GAEL TECH WORKER VERSION 15.0
// ALL SIX PARTS ASSEMBLED
// ============================================================
