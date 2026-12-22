// ============================================================
// GAEL TECH WORKER
// VERSION 15.0
// PART 1 OF 5
//
// CORE CONFIGURATION
// SECURITY
// FIREBASE AUTHENTICATION
// FIRESTORE DATABASE ENGINE
// ============================================================


// ============================================================
// 1. APPLICATION CONFIGURATION
// ============================================================

const CONFIG = Object.freeze({

  SERVICE: "GAEL TECH API",

  VERSION: "15.0",

  ADMIN_EMAIL: "gaelmpango080@gmail.com",

  ALLOWED_ORIGIN:
    "https://gaelpro1.github.io",

  FIREBASE_PROJECT_ID:
    "gael-tech",

  FIREBASE_AUTH_DOMAIN:
    "gael-tech.firebaseapp.com",

  FIREBASE_DATABASE_URL:
    "https://gael-tech-default-rtdb.europe-west1.firebasedatabase.app",

  REGISTRATION_FEE: 5000,

  MINIMUM_WITHDRAWAL: 10000,

  TASK_REWARD_POINTS: 50,

  DAILY_TASK_LIMIT: 3,

  REFERRAL_COMMISSIONS: [
    1500,
    750,
    300
  ],

  MAX_REQUEST_SIZE: 20000,

  MAX_PAGE_SIZE: 500

});


// ============================================================
// 2. COLLECTION ALLOWLIST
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
// 3. GENERAL RESPONSE FUNCTIONS
// ============================================================

function json(data, status = 200, extraHeaders = {}) {

  return new Response(

    JSON.stringify(data),

    {
      status,

      headers: {

        "Content-Type":
          "application/json; charset=utf-8",

        "Cache-Control":
          "no-store, no-cache, must-revalidate",

        ...extraHeaders

      }

    }

  );

}


function success(data = {}, status = 200) {

  return json({

    success: true,

    ...data

  }, status);

}


function failure(message, status = 400, details = {}) {

  return json({

    success: false,

    error: String(message || "Request failed."),

    ...details

  }, status);

}


function createError(message, status = 400) {

  const error = new Error(message);

  error.status = status;

  return error;

}


// ============================================================
// 4. SECURITY AND INPUT VALIDATION
// ============================================================

function safeText(value, maxLength = 200) {

  if (value === null || value === undefined) {
    return "";
  }

  return String(value)
    .trim()
    .slice(0, maxLength);

}


function safeId(value, maxLength = 128) {

  const id = safeText(value, maxLength);

  if (!id) {
    throw createError("A valid document ID is required.");
  }

  if (
    id.includes("/") ||
    id.includes("\\") ||
    id.includes("..")
  ) {
    throw createError("Invalid document ID.");
  }

  return id;

}


function safeNumber(
  value,
  minimum = 0,
  maximum = 1000000000
) {

  const number = Number(value);

  if (!Number.isFinite(number)) {
    throw createError("Invalid numeric value.");
  }

  if (number < minimum || number > maximum) {
    throw createError("Numeric value is outside the permitted range.");
  }

  return number;

}


function normalizeEmail(value) {

  return safeText(value, 254).toLowerCase();

}


function normalizePhone(value) {

  return safeText(value, 30)
    .replace(/[^\d+]/g, "");

}


function generateId() {

  return crypto.randomUUID();

}


function nowISO() {

  return new Date().toISOString();

}


function isAllowedCollection(collection) {

  return COLLECTIONS.includes(collection);

}


function validateCollection(collection) {

  if (!isAllowedCollection(collection)) {

    throw createError(
      "Database collection is not permitted.",
      403
    );

  }

  return collection;

}


// ============================================================
// 5. REQUEST BODY READER
// ============================================================

async function readBody(request) {

  const contentLength = Number(
    request.headers.get("Content-Length") || 0
  );

  if (contentLength > CONFIG.MAX_REQUEST_SIZE) {

    throw createError(
      "Request is too large.",
      413
    );

  }

  const raw = await request.text();

  if (raw.length > CONFIG.MAX_REQUEST_SIZE) {

    throw createError(
      "Request is too large.",
      413
    );

  }

  if (!raw.trim()) {
    return {};
  }

  let body;

  try {

    body = JSON.parse(raw);

  } catch {

    throw createError(
      "Invalid JSON request.",
      400
    );

  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {

    throw createError(
      "Invalid request body.",
      400
    );

  }

  return body;

}


// ============================================================
// 6. FIREBASE CONFIGURATION VALIDATION
// ============================================================

function getFirebaseWebApiKey(env) {

  const key = safeText(
    env.FIREBASE_WEB_API_KEY,
    300
  );

  if (!key) {

    throw createError(
      "Missing FIREBASE_WEB_API_KEY Cloudflare secret.",
      500
    );

  }

  return key;

}


function getServiceAccount(env) {

  const raw = env.FIREBASE_SERVICE_ACCOUNT;

  if (!raw) {

    throw createError(
      "Missing FIREBASE_SERVICE_ACCOUNT Cloudflare secret.",
      500
    );

  }

  let account;

  try {

    account = typeof raw === "string"
      ? JSON.parse(raw)
      : raw;

  } catch {

    throw createError(
      "FIREBASE_SERVICE_ACCOUNT is not valid JSON.",
      500
    );

  }

  if (
    !account.client_email ||
    !account.private_key ||
    !account.project_id
  ) {

    throw createError(
      "Firebase service account credentials are incomplete.",
      500
    );

  }

  if (
    account.project_id !== CONFIG.FIREBASE_PROJECT_ID
  ) {

    throw createError(
      "Firebase service account belongs to another project.",
      500
    );

  }

  return account;

}


// ============================================================
// 7. BASE64URL UTILITIES
// ============================================================

function base64UrlEncode(value) {

  const bytes = value instanceof Uint8Array
    ? value
    : new TextEncoder().encode(String(value));

  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");

}


function base64UrlDecode(value) {

  const normalized = String(value)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const padded = normalized.padEnd(
    Math.ceil(normalized.length / 4) * 4,
    "="
  );

  const binary = atob(padded);

  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {

    bytes[i] = binary.charCodeAt(i);

  }

  return bytes;

}


// ============================================================
// 8. IMPORT FIREBASE SERVICE ACCOUNT PRIVATE KEY
// ============================================================

async function importServiceAccountPrivateKey(pem) {

  const cleaned = String(pem)
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");

  if (!cleaned) {

    throw createError(
      "Firebase private key is empty.",
      500
    );

  }

  const binary = atob(cleaned);

  const keyBytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {

    keyBytes[i] = binary.charCodeAt(i);

  }

  try {

    return await crypto.subtle.importKey(

      "pkcs8",

      keyBytes,

      {
        name: "RSASSA-PKCS1-v1_5",
        hash: "SHA-256"
      },

      false,

      ["sign"]

    );

  } catch {

    throw createError(
      "Could not import Firebase service account private key.",
      500
    );

  }

}


// ============================================================
// 9. FIREBASE GOOGLE ACCESS TOKEN
// ============================================================

let cachedGoogleToken = null;

async function getGoogleAccessToken(env) {

  const currentTime = Math.floor(Date.now() / 1000);

  if (
    cachedGoogleToken &&
    cachedGoogleToken.expiresAt > currentTime + 60
  ) {

    return cachedGoogleToken.accessToken;

  }

  const account = getServiceAccount(env);

  const privateKey = await importServiceAccountPrivateKey(
    account.private_key
  );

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

    iat: currentTime,

    exp: currentTime + 3600

  };

  const unsignedToken =

    base64UrlEncode(JSON.stringify(header)) +

    "." +

    base64UrlEncode(JSON.stringify(payload));


  const signature = await crypto.subtle.sign(

    {
      name: "RSASSA-PKCS1-v1_5"
    },

    privateKey,

    new TextEncoder().encode(unsignedToken)

  );


  const jwt =

    unsignedToken +

    "." +

    base64UrlEncode(new Uint8Array(signature));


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

        assertion: jwt

      })

    }

  );


  const result = await response.json();


  if (
    !response.ok ||
    !result.access_token
  ) {

    console.error(
      "Google token error:",
      result.error_description || result.error
    );

    throw createError(
      "Could not authenticate with Google Firestore.",
      502
    );

  }


  cachedGoogleToken = {

    accessToken: result.access_token,

    expiresAt:
      currentTime + Number(result.expires_in || 3600)

  };


  return cachedGoogleToken.accessToken;

}


// ============================================================
// 10. FIRESTORE URL
// ============================================================

function firestoreBaseURL() {

  return (
    "https://firestore.googleapis.com/v1/projects/" +

    CONFIG.FIREBASE_PROJECT_ID +

    "/databases/(default)/documents"
  );

}


function firestoreDocumentPath(collection, documentId) {

  validateCollection(collection);

  const id = safeId(documentId);

  return (
    firestoreBaseURL() +

    "/" +

    encodeURIComponent(collection) +

    "/" +

    encodeURIComponent(id)
  );

}


// ============================================================
// 11. FIRESTORE REQUEST ENGINE
// ============================================================

async function firestoreRequest(
  env,
  url,
  options = {}
) {

  const accessToken = await getGoogleAccessToken(env);

  const headers = {

    Authorization:
      "Bearer " + accessToken,

    Accept:
      "application/json",

    ...(options.body
      ? { "Content-Type": "application/json" }
      : {}),

    ...(options.headers || {})

  };


  let response;

  try {

    response = await fetch(url, {

      method: options.method || "GET",

      headers,

      body: options.body

    });

  } catch {

    throw createError(
      "Unable to connect to Firestore.",
      502
    );

  }


  const raw = await response.text();

  let result = {};

  try {

    result = raw ? JSON.parse(raw) : {};

  } catch {

    throw createError(
      "Firestore returned invalid JSON.",
      502
    );

  }


  if (!response.ok) {

    console.error(
      "Firestore error:",
      response.status,
      result.error?.message || raw.slice(0, 500)
    );

    const status = response.status === 404
      ? 404
      : response.status === 409 || response.status === 412
        ? 409
        : response.status >= 500
          ? 502
          : 400;

    throw createError(
      result.error?.message || "Firestore operation failed.",
      status
    );

  }


  return result;

}


// ============================================================
// 12. FIRESTORE VALUE ENCODING
// ============================================================

function toFirestoreValue(value) {

  if (value === null || value === undefined) {

    return {
      nullValue: null
    };

  }

  if (typeof value === "boolean") {

    return {
      booleanValue: value
    };

  }

  if (typeof value === "string") {

    return {
      stringValue: value
    };

  }

  if (typeof value === "number") {

    if (!Number.isFinite(value)) {

      throw createError(
        "Invalid database number."
      );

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

  if (Array.isArray(value)) {

    return {

      arrayValue: {

        values: value.map(toFirestoreValue)

      }

    };

  }

  if (typeof value === "object") {

    const fields = {};

    for (const [key, item] of Object.entries(value)) {

      fields[key] = toFirestoreValue(item);

    }

    return {

      mapValue: {

        fields

      }

    };

  }

  throw createError(
    "Unsupported Firestore value type."
  );

}


function encodeFirestoreFields(data) {

  const fields = {};

  for (const [key, value] of Object.entries(data || {})) {

    if (
      key === "__proto__" ||
      key === "constructor" ||
      key === "prototype"
    ) {

      throw createError(
        "Invalid database field."
      );

    }

    fields[key] = toFirestoreValue(value);

  }

  return fields;

}


// ============================================================
// 13. FIRESTORE VALUE DECODING
// ============================================================

function fromFirestoreValue(value) {

  if (!value || typeof value !== "object") {
    return null;
  }

  if ("nullValue" in value) {
    return null;
  }

  if ("stringValue" in value) {
    return value.stringValue;
  }

  if ("booleanValue" in value) {
    return value.booleanValue;
  }

  if ("integerValue" in value) {
    return Number(value.integerValue);
  }

  if ("doubleValue" in value) {
    return Number(value.doubleValue);
  }

  if ("timestampValue" in value) {
    return value.timestampValue;
  }

  if ("referenceValue" in value) {
    return value.referenceValue;
  }

  if ("arrayValue" in value) {

    return (
      value.arrayValue.values || []
    ).map(fromFirestoreValue);

  }

  if ("mapValue" in value) {

    return decodeFirestoreFields(
      value.mapValue.fields || {}
    );

  }

  return null;

}


function decodeFirestoreFields(fields) {

  const result = {};

  for (const [key, value] of Object.entries(fields || {})) {

    result[key] = fromFirestoreValue(value);

  }

  return result;

}


// ============================================================
// 14. FIRESTORE DOCUMENT READER
// ============================================================

async function getDocumentOrNull(
  env,
  collection,
  documentId
) {

  const url = firestoreDocumentPath(
    collection,
    documentId
  );

  try {

    const document = await firestoreRequest(
      env,
      url
    );

    return {

      id: document.name.split("/").pop(),

      fields: document.fields || {},

      data: decodeFirestoreFields(
        document.fields || {}
      ),

      updateTime: document.updateTime || null,

      createTime: document.createTime || null

    };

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

    throw createError(
      "Requested database record was not found.",
      404
    );

  }

  return document;

}


// ============================================================
// 15. FIRESTORE COLLECTION READER
// ============================================================

async function getCollection(
  env,
  collection,
  maximum = CONFIG.MAX_PAGE_SIZE
) {

  validateCollection(collection);

  const limit = Math.min(

    Math.max(
      Number(maximum) || CONFIG.MAX_PAGE_SIZE,
      1
    ),

    CONFIG.MAX_PAGE_SIZE

  );


  const results = [];

  let pageToken = null;


  do {

    const url = new URL(

      firestoreBaseURL() +

      "/" +

      encodeURIComponent(collection)

    );

    url.searchParams.set(
      "pageSize",
      String(Math.min(100, limit - results.length))
    );

    if (pageToken) {

      url.searchParams.set(
        "pageToken",
        pageToken
      );

    }


    const response = await firestoreRequest(
      env,
      url.toString()
    );


    for (const document of response.documents || []) {

      results.push({

        id: document.name.split("/").pop(),

        ...decodeFirestoreFields(
          document.fields || {}
        ),

        _updateTime: document.updateTime || null

      });

      if (results.length >= limit) {
        break;
      }

    }


    pageToken = results.length < limit
      ? response.nextPageToken || null
      : null;


  } while (pageToken);


  return results;

}


// ============================================================
// 16. FIRESTORE ATOMIC WRITE BUILDERS
// ============================================================

function makeCreateWrite(
  collection,
  documentId,
  data
) {

  validateCollection(collection);

  const id = safeId(documentId);

  return {

    update: {

      name:
        "projects/" +

        CONFIG.FIREBASE_PROJECT_ID +

        "/databases/(default)/documents/" +

        collection +

        "/" +

        id,

      fields: encodeFirestoreFields(data)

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

  if (!updateTime) {

    throw createError(
      "A Firestore update-time precondition is required."
    );

  }


  const fields = encodeFirestoreFields(data);

  const fieldPaths = Object.keys(fields);


  if (!fieldPaths.length) {

    throw createError(
      "No fields were provided for the update."
    );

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

      fieldPaths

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

  if (!updateTime) {

    throw createError(
      "A Firestore update-time precondition is required."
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
// 17. FIRESTORE ATOMIC COMMIT
// ============================================================

async function commitWrites(env, writes) {

  if (!Array.isArray(writes) || writes.length === 0) {

    throw createError(
      "No database operations were supplied."
    );

  }

  if (writes.length > 400) {

    throw createError(
      "Too many database operations in one transaction."
    );

  }


  const url =

    "https://firestore.googleapis.com/v1/projects/" +

    CONFIG.FIREBASE_PROJECT_ID +

    "/databases/(default)/documents:commit";


  return await firestoreRequest(

    env,

    url,

    {

      method: "POST",

      body: JSON.stringify({

        writes

      })

    }

  );

}


// ============================================================
// 18. SIMPLE DATABASE HELPERS
// ============================================================

async function createDocument(
  env,
  collection,
  documentId,
  data
) {

  return commitWrites(

    env,

    [

      makeCreateWrite(
        collection,
        documentId,
        data
      )

    ]

  );

}


async function updateDocument(
  env,
  collection,
  documentId,
  data,
  updateTime
) {

  return commitWrites(

    env,

    [

      makeUpdateWrite(
        collection,
        documentId,
        data,
        updateTime
      )

    ]

  );

}


// ============================================================
// END OF PART 1
// PART 2 CONTINUES FROM HERE
// ============================================================// ============================================================
// GAEL TECH WORKER
// VERSION 15.0
// PART 2 OF 5
//
// FIREBASE AUTHENTICATION
// MEMBER SECURITY
// USER PROFILE OPERATIONS
// DATABASE QUERY HELPERS
// ============================================================


// ============================================================
// 19. FIREBASE ID TOKEN VERIFICATION
// ============================================================

async function verifyFirebaseToken(token, env) {

  if (!token || typeof token !== "string") {

    throw createError(
      "Authentication token is required.",
      401
    );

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


  let result = {};

  try {
    result = await response.json();
  } catch {}


  if (!response.ok) {

    throw createError(
      "Invalid or expired Firebase authentication token.",
      401
    );

  }


  const user = result.users?.[0];

  if (!user || !user.localId) {

    throw createError(
      "Firebase user could not be verified.",
      401
    );

  }


  return {

    uid: user.localId,

    email: normalizeEmail(user.email || ""),

    phoneNumber: normalizePhone(user.phoneNumber || ""),

    displayName: safeText(user.displayName || "", 150),

    emailVerified: user.emailVerified === true,

    disabled: user.disabled === true,

    providerId:
      user.providerUserInfo?.[0]?.providerId || "unknown"

  };

}


// ============================================================
// 20. AUTHORIZATION HEADER
// ============================================================

function getBearerToken(request) {

  const authorization =
    request.headers.get("Authorization") || "";

  const match = authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {

    throw createError(
      "Authorization bearer token is missing.",
      401
    );

  }

  return match[1].trim();

}


// ============================================================
// 21. AUTHENTICATE REQUEST
// ============================================================

async function authenticateRequest(request, env) {

  const token = getBearerToken(request);

  const user = await verifyFirebaseToken(
    token,
    env
  );


  if (user.disabled) {

    throw createError(
      "This account has been disabled.",
      403
    );

  }


  return user;

}


// ============================================================
// 22. ADMIN AUTHORIZATION
// ============================================================

async function requireAdmin(authUser, env) {

  if (
    !authUser ||
    normalizeEmail(authUser.email) !==
      CONFIG.ADMIN_EMAIL
  ) {

    throw createError(
      "Administrator access denied.",
      403
    );

  }


  const profile = await getDocumentOrNull(

    env,

    "users",

    authUser.uid

  );


  if (
    profile &&
    (
      profile.data.status === "suspended" ||
      profile.data.status === "blocked" ||
      profile.data.accountStatus === "suspended" ||
      profile.data.accountStatus === "blocked"
    )
  ) {

    throw createError(
      "Administrator account is disabled.",
      403
    );

  }


  return {

    uid: authUser.uid,

    email: authUser.email,

    name: CONFIG.ADMIN_EMAIL

  };

}


// ============================================================
// 23. MEMBER PROFILE
// ============================================================

async function getMemberProfile(env, uid) {

  const user = await getDocumentOrNull(

    env,

    "users",

    uid

  );


  if (!user) {

    throw createError(
      "Member profile does not exist.",
      404
    );

  }


  return {

    id: user.id,

    ...user.data,

    _updateTime: user.updateTime

  };

}


// ============================================================
// 24. MEMBER ACCOUNT STATUS
// ============================================================

function getMemberAccessStatus(profile) {

  if (!profile) {

    return {

      allowed: false,

      status: "profile_missing",

      message: "Member profile not found."

    };

  }


  const status = String(
    profile.status || ""
  ).toLowerCase();


  const accountStatus = String(
    profile.accountStatus || ""
  ).toLowerCase();


  if (
    status === "suspended" ||
    status === "blocked" ||
    accountStatus === "suspended" ||
    accountStatus === "blocked"
  ) {

    return {

      allowed: false,

      status: "suspended",

      message: "Your account has been suspended."

    };

  }


  const paymentApproved =
    profile.paymentStatus === "approved";


  const registrationApproved =
    profile.registrationStatus === "approved";


  if (!paymentApproved || !registrationApproved) {

    return {

      allowed: false,

      status: "payment_required",

      message:
        "Your registration payment is awaiting approval."

    };

  }


  if (
    profile.status &&
    profile.status !== "active"
  ) {

    return {

      allowed: false,

      status: "inactive",

      message: "Your account is not active."

    };

  }


  return {

    allowed: true,

    status: "active",

    message: "Your account is active."

  };

}


// ============================================================
// 25. REQUIRE ACTIVE MEMBER
// ============================================================

async function requireActiveMember(env, uid) {

  const profile = await getMemberProfile(
    env,
    uid
  );


  const access = getMemberAccessStatus(profile);


  if (!access.allowed) {

    throw createError(
      access.message,
      403
    );

  }


  return profile;

}


// ============================================================
// 26. MEMBER BALANCE NORMALIZATION
// ============================================================

function normalizeMemberBalances(profile) {

  return {

    cashBalance: safeNumber(
      profile.cashBalance ?? 0
    ),

    pointsBalance: safeNumber(
      profile.pointsBalance ?? 0
    ),

    referralBalance: safeNumber(
      profile.referralBalance ?? 0
    )

  };

}


// ============================================================
// 27. MEMBER PROFILE UPDATE
// ============================================================

async function updateMemberProfile(
  env,
  uid,
  changes
) {

  const allowedFields = [

    "fullName",

    "phone",

    "country",

    "city",

    "profileImage"

  ];


  const update = {

    updatedAt: nowISO()

  };


  for (const field of allowedFields) {

    if (changes[field] !== undefined) {

      update[field] = safeText(
        changes[field],
        field === "profileImage" ? 1000 : 150
      );

    }

  }


  const current = await getDocument(
    env,
    "users",
    uid
  );


  await updateDocument(

    env,

    "users",

    uid,

    update,

    current.updateTime

  );


  return await getMemberProfile(
    env,
    uid
  );

}


// ============================================================
// 28. FIND USER BY REFERRAL CODE
// ============================================================

async function findUserByReferralCode(env, code) {

  const referralCode = safeText(
    code,
    40
  ).toUpperCase();


  if (!referralCode) {
    return null;
  }


  const codeDocument = await getDocumentOrNull(

    env,

    "referralCodes",

    referralCode

  );


  if (!codeDocument) {
    return null;
  }


  const uid = safeText(
    codeDocument.data.uid,
    128
  );


  if (!uid) {
    return null;
  }


  return await getDocumentOrNull(

    env,

    "users",

    uid

  );

}


// ============================================================
// 29. CHECK REFERRAL CODE AVAILABILITY
// ============================================================

async function referralCodeExists(env, code) {

  const document = await getDocumentOrNull(

    env,

    "referralCodes",

    safeText(code, 40).toUpperCase()

  );


  return Boolean(document);

}


// ============================================================
// 30. PAGINATION HELPERS
// ============================================================

function paginate(items, page = 1, pageSize = 50) {

  const currentPage = Math.max(
    1,
    Math.floor(Number(page) || 1)
  );


  const size = Math.min(

    CONFIG.MAX_PAGE_SIZE,

    Math.max(
      1,
      Math.floor(Number(pageSize) || 50)
    )

  );


  const start = (currentPage - 1) * size;


  return {

    items: items.slice(
      start,
      start + size
    ),

    pagination: {

      page: currentPage,

      pageSize: size,

      total: items.length,

      totalPages: Math.ceil(
        items.length / size
      )

    }

  };

}


// ============================================================
// 31. TRANSACTION RECORD
// ============================================================

function buildTransaction(data) {

  return {

    id: data.id || generateId(),

    uid: safeId(data.uid),

    type: safeText(data.type, 40),

    amount: safeNumber(
      data.amount,
      0
    ),

    currency: "FC",

    status: safeText(
      data.status || "completed",
      30
    ),

    description: safeText(
      data.description || "",
      300
    ),

    reference: safeText(
      data.reference || "",
      150
    ),

    createdAt: nowISO()

  };

}


// ============================================================
// 32. WRITE ADMIN ACTIVITY LOG
// ============================================================

async function writeAdminLog(
  env,
  admin,
  data
) {

  const id = generateId();


  const log = {

    uid: admin.uid,

    adminEmail: admin.email,

    action: safeText(
      data.action,
      100
    ),

    targetId: safeText(
      data.targetId || "",
      128
    ),

    details: safeText(
      data.details || "",
      500
    ),

    createdAt: nowISO()

  };


  await createDocument(

    env,

    "adminLogs",

    id,

    log

  );


  return log;

}


// ============================================================
// 33. WRITE MEMBER NOTIFICATION
// ============================================================

async function createMemberNotification(
  env,
  uid,
  title,
  message,
  type = "info"
) {

  const id = generateId();


  const notification = {

    uid: uid || null,

    title: safeText(title, 150),

    message: safeText(message, 500),

    type: safeText(type, 30),

    read: false,

    createdAt: nowISO()

  };


  await createDocument(

    env,

    "notifications",

    id,

    notification

  );


  return notification;

}


// ============================================================
// 34. MEMBER NOTIFICATION READER
// ============================================================

async function getMemberNotifications(env, uid) {

  const notifications = await getCollection(

    env,

    "notifications",

    500

  );


  return notifications

    .filter(item =>
      item.uid === uid ||
      item.uid === null
    )

    .sort((a, b) =>
      String(b.createdAt || "")
        .localeCompare(String(a.createdAt || ""))
    );

}


// ============================================================
// 35. MEMBER TRANSACTION HISTORY
// ============================================================

async function getMemberTransactions(env, uid) {

  const transactions = await getCollection(

    env,

    "transactions",

    500

  );


  return transactions

    .filter(item => item.uid === uid)

    .sort((a, b) =>
      String(b.createdAt || "")
        .localeCompare(String(a.createdAt || ""))
    );

}


// ============================================================
// 36. MEMBER REFERRAL HISTORY
// ============================================================

async function getMemberReferralHistory(env, uid) {

  const referrals = await getCollection(

    env,

    "referrals",

    500

  );


  return referrals

    .filter(item =>
      item.sponsorUid === uid ||
      item.referrerUid === uid
    )

    .sort((a, b) =>
      String(b.createdAt || "")
        .localeCompare(String(a.createdAt || ""))
    );

}


// ============================================================
// 37. MEMBER TASK HISTORY
// ============================================================

async function getMemberTaskHistory(env, uid) {

  const submissions = await getCollection(

    env,

    "taskSubmissions",

    500

  );


  return submissions

    .filter(item => item.uid === uid)

    .sort((a, b) =>
      String(b.createdAt || "")
        .localeCompare(String(a.createdAt || ""))
    );

}


// ============================================================
// END OF PART 2
// PART 3 CONTINUES FROM HERE
// ============================================================// GAEL TECH WORKER VERSION 15.0
// PART 3 OF 5
// MEMBER REGISTRATION, PROFILE AND DASHBOARD

/* ---------------------------------------------------------
   MEMBER REGISTRATION
--------------------------------------------------------- */

async function registerMember(request, env, authUser) {
  const body = await readBody(request);

  const uid = safeId(authUser.localId || authUser.uid);
  const email = normalizeEmail(authUser.email);
  const fullName = safeText(body.fullName || body.name, 100);
  const phone = normalizePhone(body.phone);
  const sponsorCode = safeText(body.sponsorCode || body.referralCode, 30).toUpperCase();

  if (!uid || !email || !fullName || !phone || !sponsorCode) {
    throw createError(400, "All registration fields are required.");
  }

  if (!/^\+243[0-9]{9}$/.test(phone)) {
    throw createError(400, "Invalid DRC phone number.");
  }

  const existingUser = await getDocumentOrNull(env, "users", uid);

  if (existingUser) {
    throw createError(409, "This account is already registered.");
  }

  const sponsor = await findUserByReferralCode(env, sponsorCode);

  if (!sponsor) {
    throw createError(400, "Invalid sponsor referral code.");
  }

  if (sponsor.uid === uid) {
    throw createError(400, "You cannot use your own referral code.");
  }

  const phoneConflict = await findUserByPhone(env, phone);

  if (phoneConflict) {
    throw createError(409, "This phone number is already registered.");
  }

  const referralCode = await generateUniqueReferralCode(env);

  const timestamp = nowISO();

  const profile = {
    uid,
    email,
    fullName,
    phone,
    referralCode,
    sponsorUid: sponsor.uid,
    sponsorCode,
    role: "member",
    status: "pending",
    registrationStatus: "pending",
    paymentStatus: "unpaid",
    accountStatus: "pending",
    cashBalance: 0,
    referralBalance: 0,
    pointsBalance: 0,
    entertainmentPoints: 0,
    createdAt: timestamp,
    updatedAt: timestamp
  };

  const writes = [
    makeCreateWrite("users", uid, profile),
    makeCreateWrite("referralCodes", referralCode, {
      uid,
      code: referralCode,
      createdAt: timestamp
    }),
    makeCreateWrite("referrals", uid, {
      uid,
      referredUid: uid,
      sponsorUid: sponsor.uid,
      sponsorCode,
      status: "pending",
      createdAt: timestamp
    }),
    makeCreateWrite("registrationPayments", uid, {
      uid,
      userUid: uid,
      amount: CONFIG.REGISTRATION_FEE,
      currency: "FC",
      status: "unpaid",
      createdAt: timestamp,
      updatedAt: timestamp
    })
  ];

  await commitWrites(env, writes);

  return {
    uid,
    profile,
    registrationFee: CONFIG.REGISTRATION_FEE,
    currency: "FC",
    paymentStatus: "unpaid",
    registrationStatus: "pending"
  };
}

/* ---------------------------------------------------------
   PHONE DUPLICATE CHECK
--------------------------------------------------------- */

async function findUserByPhone(env, phone) {
  const users = await getCollection(env, "users", 500);

  return users.find(user => normalizePhone(user.phone) === phone) || null;
}

/* ---------------------------------------------------------
   UNIQUE REFERRAL CODE
--------------------------------------------------------- */

async function generateUniqueReferralCode(env) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  for (let attempt = 0; attempt < 15; attempt++) {
    let code = "GT";

    for (let i = 0; i < 10; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }

    const exists = await referralCodeExists(env, code);

    if (!exists) {
      return code;
    }
  }

  throw createError(503, "Could not generate a referral code. Try again.");
}

/* ---------------------------------------------------------
   MEMBER PROFILE
--------------------------------------------------------- */

async function getMemberProfileRoute(env, authUser) {
  const uid = safeId(authUser.localId || authUser.uid);

  const profile = await getMemberProfile(env, uid);

  if (!profile) {
    throw createError(404, "Member profile not found.");
  }

  return {
    profile: normalizeMemberBalances(profile),
    access: getMemberAccessStatus(profile)
  };
}

async function updateMemberProfileRoute(request, env, authUser) {
  const uid = safeId(authUser.localId || authUser.uid);
  const body = await readBody(request);

  const updated = await updateMemberProfile(env, uid, {
    fullName: body.fullName,
    phone: body.phone,
    country: body.country,
    city: body.city,
    profileImage: body.profileImage
  });

  return {
    profile: normalizeMemberBalances(updated)
  };
}

/* ---------------------------------------------------------
   MEMBER DASHBOARD
--------------------------------------------------------- */

async function getMemberDashboard(env, authUser) {
  const uid = safeId(authUser.localId || authUser.uid);

  const profile = await getMemberProfile(env, uid);

  if (!profile) {
    throw createError(404, "Member profile not found.");
  }

  const access = getMemberAccessStatus(profile);

  if (!access.active) {
    return {
      profile: normalizeMemberBalances(profile),
      access,
      dashboard: null
    };
  }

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

  return {
    profile: normalizeMemberBalances(profile),
    access,
    dashboard: {
      cashBalance: safeNumber(profile.cashBalance),
      referralBalance: safeNumber(profile.referralBalance),
      pointsBalance: safeNumber(
        profile.pointsBalance ?? profile.entertainmentPoints
      ),
      referralsCount: referrals.length,
      completedTasks: tasks.filter(
        task => task.status === "approved"
      ).length,
      pendingTasks: tasks.filter(
        task => task.status === "pending"
      ).length,
      recentTransactions: paginate(transactions, 10),
      recentReferrals: paginate(referrals, 10),
      recentTasks: paginate(tasks, 10),
      unreadNotifications: notifications.filter(
        notification => notification.read !== true
      ).length
    }
  };
}

/* ---------------------------------------------------------
   MEMBER TRANSACTIONS
--------------------------------------------------------- */

async function getMemberTransactionsRoute(env, authUser) {
  const uid = safeId(authUser.localId || authUser.uid);

  await requireActiveMember(env, uid);

  const transactions = await getMemberTransactions(env, uid);

  return {
    transactions: paginate(transactions, 100)
  };
}

/* ---------------------------------------------------------
   MEMBER REFERRALS
--------------------------------------------------------- */

async function getMemberReferralsRoute(env, authUser) {
  const uid = safeId(authUser.localId || authUser.uid);

  await requireActiveMember(env, uid);

  const referrals = await getMemberReferralHistory(env, uid);

  return {
    referralCode: (await getMemberProfile(env, uid)).referralCode,
    commissions: CONFIG.REFERRAL_COMMISSIONS,
    referrals: paginate(referrals, 100)
  };
}

/* ---------------------------------------------------------
   MEMBER NOTIFICATIONS
--------------------------------------------------------- */

async function getMemberNotificationsRoute(env, authUser) {
  const uid = safeId(authUser.localId || authUser.uid);

  const notifications = await getMemberNotifications(env, uid);

  return {
    notifications: paginate(notifications, 100)
  };
}

async function markNotificationAsRead(env, authUser, notificationId) {
  const uid = safeId(authUser.localId || authUser.uid);
  const id = safeId(notificationId);

  const notification = await getDocumentOrNull(
    env,
    "notifications",
    id
  );

  if (!notification || notification.uid !== uid) {
    throw createError(404, "Notification not found.");
  }

  const updated = await updateDocument(
    env,
    "notifications",
    id,
    {
      read: true,
      readAt: nowISO()
    },
    notification._updateTime
  );

  return { notification: updated };
}

/* ---------------------------------------------------------
   MEMBER ACCESS RESPONSE
--------------------------------------------------------- */

function memberAccessResponse(profile) {
  const access = getMemberAccessStatus(profile);

  return {
    active: access.active,
    status: access.status,
    paymentStatus: profile.paymentStatus || "unpaid",
    registrationStatus: profile.registrationStatus || "pending",
    message: access.active
      ? "Your account is active."
      : "Your account is awaiting approval."
  };
}

/* ---------------------------------------------------------
   MEMBER ACCOUNT STATUS
--------------------------------------------------------- */

async function getMemberAccountStatus(env, authUser) {
  const uid = safeId(authUser.localId || authUser.uid);

  const profile = await getMemberProfile(env, uid);

  if (!profile) {
    throw createError(404, "Member profile not found.");
  }

  return {
    profile: normalizeMemberBalances(profile),
    access: memberAccessResponse(profile)
  };
}

/* ---------------------------------------------------------
   MEMBER REFERRAL LINK
--------------------------------------------------------- */

function buildReferralLink(profile) {
  const code = encodeURIComponent(profile.referralCode || "");

  return `https://gaelpro1.github.io/gael-tech-new/register.html?ref=${code}`;
}

/* ---------------------------------------------------------
   MEMBER DASHBOARD SUMMARY
--------------------------------------------------------- */

async function getMemberSummary(env, authUser) {
  const uid = safeId(authUser.localId || authUser.uid);

  const profile = await getMemberProfile(env, uid);

  if (!profile) {
    throw createError(404, "Member profile not found.");
  }

  const normalized = normalizeMemberBalances(profile);

  return {
    profile: normalized,
    access: memberAccessResponse(profile),
    referralLink: buildReferralLink(profile),
    balances: {
      cash: safeNumber(normalized.cashBalance),
      referrals: safeNumber(normalized.referralBalance),
      points: safeNumber(normalized.pointsBalance)
    },
    rules: {
      registrationFee: CONFIG.REGISTRATION_FEE,
      minimumWithdrawal: CONFIG.MINIMUM_WITHDRAWAL,
      taskRewardPoints: CONFIG.TASK_REWARD_POINTS,
      dailyTaskLimit: CONFIG.DAILY_TASK_LIMIT,
      pointsAreCash: false
    }
  };
}// GAEL TECH WORKER VERSION 15.0
// PART 4 OF 5
// REGISTRATION PAYMENTS, DEPOSITS, WITHDRAWALS AND TASKS

/* ---------------------------------------------------------
   REGISTRATION PAYMENT SUBMISSION
--------------------------------------------------------- */

async function submitRegistrationPayment(request, env, authUser) {
  const body = await readBody(request);
  const uid = safeId(authUser.localId || authUser.uid);

  const profile = await getMemberProfile(env, uid);

  if (!profile) {
    throw createError(404, "Member profile not found.");
  }

  if (
    profile.paymentStatus === "approved" &&
    profile.registrationStatus === "approved"
  ) {
    throw createError(409, "Registration payment already approved.");
  }

  const method = safeText(body.method, 40);
  const reference = safeText(body.reference, 100);
  const senderPhone = normalizePhone(body.senderPhone || profile.phone);

  const allowedMethods = [
    "Airtel Money",
    "M-Pesa",
    "Orange Money",
    "Afrimoney"
  ];

  if (!allowedMethods.includes(method)) {
    throw createError(400, "Invalid payment method.");
  }

  if (!reference) {
    throw createError(400, "Payment reference is required.");
  }

  const payment = await getDocumentOrNull(
    env,
    "registrationPayments",
    uid
  );

  if (payment && payment.status === "pending") {
    throw createError(409, "A registration payment is already pending.");
  }

  const timestamp = nowISO();

  const paymentData = {
    uid,
    userUid: uid,
    amount: CONFIG.REGISTRATION_FEE,
    currency: "FC",
    method,
    reference,
    senderPhone,
    status: "pending",
    submittedAt: timestamp,
    updatedAt: timestamp
  };

  if (payment) {
    await updateDocument(
      env,
      "registrationPayments",
      uid,
      paymentData,
      payment._updateTime
    );
  } else {
    await createDocument(
      env,
      "registrationPayments",
      uid,
      paymentData
    );
  }

  await updateDocument(
    env,
    "users",
    uid,
    {
      paymentStatus: "pending",
      registrationStatus: "pending",
      updatedAt: timestamp
    },
    profile._updateTime
  );

  return {
    payment: paymentData,
    message: "Registration payment submitted for review."
  };
}

/* ---------------------------------------------------------
   DEPOSIT REQUEST
--------------------------------------------------------- */

async function submitDeposit(request, env, authUser) {
  const body = await readBody(request);
  const uid = safeId(authUser.localId || authUser.uid);

  await requireActiveMember(env, uid);

  const amount = safeNumber(body.amount);
  const method = safeText(body.method, 40);
  const reference = safeText(body.reference, 100);
  const senderPhone = normalizePhone(body.senderPhone);

  if (!Number.isInteger(amount) || amount <= 0) {
    throw createError(400, "Invalid deposit amount.");
  }

  if (!reference) {
    throw createError(400, "Payment reference is required.");
  }

  const allowedMethods = [
    "Airtel Money",
    "M-Pesa",
    "Orange Money",
    "Afrimoney"
  ];

  if (!allowedMethods.includes(method)) {
    throw createError(400, "Invalid deposit method.");
  }

  const duplicate = await findTransactionByReference(
    env,
    reference
  );

  if (duplicate) {
    throw createError(409, "This payment reference has already been used.");
  }

  const depositId = generateId("DEP");
  const timestamp = nowISO();

  const deposit = {
    id: depositId,
    uid,
    amount,
    currency: "FC",
    method,
    reference,
    senderPhone,
    status: "pending",
    createdAt: timestamp,
    updatedAt: timestamp
  };

  await createDocument(env, "deposits", depositId, deposit);

  return {
    deposit,
    message: "Deposit submitted for admin review."
  };
}

/* ---------------------------------------------------------
   WITHDRAWAL REQUEST
--------------------------------------------------------- */

async function submitWithdrawal(request, env, authUser) {
  const body = await readBody(request);
  const uid = safeId(authUser.localId || authUser.uid);

  await requireActiveMember(env, uid);

  const amount = safeNumber(body.amount);
  const method = safeText(body.method, 40);
  const phone = normalizePhone(body.phone);

  if (!Number.isInteger(amount) || amount < CONFIG.MINIMUM_WITHDRAWAL) {
    throw createError(
      400,
      `Minimum withdrawal is ${CONFIG.MINIMUM_WITHDRAWAL} FC.`
    );
  }

  const allowedMethods = [
    "Airtel Money",
    "M-Pesa",
    "Orange Money",
    "Afrimoney"
  ];

  if (!allowedMethods.includes(method)) {
    throw createError(400, "Invalid withdrawal method.");
  }

  if (!/^\+243[0-9]{9}$/.test(phone)) {
    throw createError(400, "Invalid withdrawal phone number.");
  }

  const profile = await getMemberProfile(env, uid);

  const availableBalance = safeNumber(profile.cashBalance);

  if (availableBalance < amount) {
    throw createError(400, "Insufficient available balance.");
  }

  const withdrawalId = generateId("WDR");
  const timestamp = nowISO();

  const withdrawal = {
    id: withdrawalId,
    uid,
    amount,
    currency: "FC",
    method,
    phone,
    status: "pending",
    createdAt: timestamp,
    updatedAt: timestamp
  };

  const updatedProfile = {
    ...profile,
    cashBalance: availableBalance - amount,
    updatedAt: timestamp
  };

  const writes = [
    makeCreateWrite("withdrawals", withdrawalId, withdrawal),
    makeUpdateWrite(
      "users",
      uid,
      updatedProfile,
      profile._updateTime
    )
  ];

  await commitWrites(env, writes);

  return {
    withdrawal,
    availableBalance: updatedProfile.cashBalance,
    message: "Withdrawal request submitted."
  };
}

/* ---------------------------------------------------------
   TRANSACTION REFERENCE CHECK
--------------------------------------------------------- */

async function findTransactionByReference(env, reference) {
  const collections = [
    "deposits",
    "registrationPayments"
  ];

  for (const collection of collections) {
    const records = await getCollection(env, collection, 500);

    const match = records.find(
      item => item.reference === reference
    );

    if (match) return match;
  }

  return null;
}

/* ---------------------------------------------------------
   TASK LIST
--------------------------------------------------------- */

async function getAvailableTasks(env, authUser) {
  const uid = safeId(authUser.localId || authUser.uid);

  await requireActiveMember(env, uid);

  const tasks = await getCollection(env, "tasks", 500);

  const availableTasks = tasks.filter(
    task => task.active === true
  );

  return {
    tasks: availableTasks,
    rewardPoints: CONFIG.TASK_REWARD_POINTS,
    dailyLimit: CONFIG.DAILY_TASK_LIMIT,
    pointsAreCash: false
  };
}

/* ---------------------------------------------------------
   TASK SUBMISSION
--------------------------------------------------------- */

async function submitTask(request, env, authUser) {
  const body = await readBody(request);
  const uid = safeId(authUser.localId || authUser.uid);
  const taskId = safeId(body.taskId);

  await requireActiveMember(env, uid);

  const task = await getDocumentOrNull(env, "tasks", taskId);

  if (!task || task.active !== true) {
    throw createError(404, "Task is unavailable.");
  }

  const existing = await getCollection(
    env,
    "taskSubmissions",
    500
  );

  const today = new Date().toISOString().slice(0, 10);

  const todaySubmissions = existing.filter(item =>
    item.uid === uid &&
    item.createdAt?.slice(0, 10) === today
  );

  if (todaySubmissions.length >= CONFIG.DAILY_TASK_LIMIT) {
    throw createError(429, "Daily task limit reached.");
  }

  const duplicate = todaySubmissions.some(item =>
    item.taskId === taskId &&
    ["pending", "approved"].includes(item.status)
  );

  if (duplicate) {
    throw createError(409, "This task has already been submitted today.");
  }

  const submissionId = generateId("TSK");
  const timestamp = nowISO();

  const submission = {
    id: submissionId,
    uid,
    taskId,
    taskTitle: safeText(task.title, 120),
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

  return {
    submission,
    message: "Task submitted for review. Points are awarded after approval."
  };
}

/* ---------------------------------------------------------
   MEMBER TASK HISTORY
--------------------------------------------------------- */

async function getMemberTasksRoute(env, authUser) {
  const uid = safeId(authUser.localId || authUser.uid);

  await requireActiveMember(env, uid);

  const tasks = await getMemberTaskHistory(env, uid);

  return {
    tasks: paginate(tasks, 100),
    rewardPoints: CONFIG.TASK_REWARD_POINTS,
    dailyLimit: CONFIG.DAILY_TASK_LIMIT,
    pointsAreCash: false
  };
}

/* ---------------------------------------------------------
   MEMBER WALLET SUMMARY
--------------------------------------------------------- */

async function getWalletSummary(env, authUser) {
  const uid = safeId(authUser.localId || authUser.uid);

  const profile = await getMemberProfile(env, uid);

  if (!profile) {
    throw createError(404, "Member profile not found.");
  }

  return {
    cashBalance: safeNumber(profile.cashBalance),
    referralBalance: safeNumber(profile.referralBalance),
    pointsBalance: safeNumber(
      profile.pointsBalance ?? profile.entertainmentPoints
    ),
    minimumWithdrawal: CONFIG.MINIMUM_WITHDRAWAL,
    currency: "FC",
    pointsAreCash: false
  };
}// GAEL TECH WORKER VERSION 15.0
// PART 5 OF 5
// ADMIN PANEL, ROUTER, CORS AND WORKER EXPORT

/* ---------------------------------------------------------
   ADMIN OVERVIEW
--------------------------------------------------------- */

async function getAdminOverview(env) {
  const [
    users,
    registrationPayments,
    deposits,
    withdrawals,
    referrals,
    taskSubmissions
  ] = await Promise.all([
    getCollection(env, "users", 500),
    getCollection(env, "registrationPayments", 500),
    getCollection(env, "deposits", 500),
    getCollection(env, "withdrawals", 500),
    getCollection(env, "referrals", 500),
    getCollection(env, "taskSubmissions", 500)
  ]);

  return {
    statistics: {
      totalUsers: users.length,
      activeUsers: users.filter(
        user => getMemberAccessStatus(user).active
      ).length,
      pendingUsers: users.filter(
        user => user.registrationStatus !== "approved"
      ).length,
      suspendedUsers: users.filter(
        user => ["suspended", "blocked"].includes(user.status)
      ).length,
      pendingRegistrationPayments: registrationPayments.filter(
        payment => payment.status === "pending"
      ).length,
      pendingDeposits: deposits.filter(
        deposit => deposit.status === "pending"
      ).length,
      pendingWithdrawals: withdrawals.filter(
        withdrawal => withdrawal.status === "pending"
      ).length,
      totalReferrals: referrals.length,
      pendingTasks: taskSubmissions.filter(
        task => task.status === "pending"
      ).length
    },
    recentUsers: users.slice(-10).reverse(),
    recentDeposits: deposits.slice(-10).reverse(),
    recentWithdrawals: withdrawals.slice(-10).reverse()
  };
}

/* ---------------------------------------------------------
   ADMIN USER MANAGEMENT
--------------------------------------------------------- */

async function getAdminUsers(env) {
  const users = await getCollection(env, "users", 500);

  return {
    users: users.map(user => ({
      uid: user.uid,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      referralCode: user.referralCode,
      status: user.status,
      paymentStatus: user.paymentStatus,
      registrationStatus: user.registrationStatus,
      cashBalance: safeNumber(user.cashBalance),
      referralBalance: safeNumber(user.referralBalance),
      pointsBalance: safeNumber(
        user.pointsBalance ?? user.entertainmentPoints
      ),
      createdAt: user.createdAt
    }))
  };
}

async function updateAdminUserStatus(request, env, admin) {
  const body = await readBody(request);

  const uid = safeId(body.uid);
  const status = safeText(body.status, 30);

  if (!uid) {
    throw createError(400, "User ID is required.");
  }

  if (!["active", "suspended", "blocked"].includes(status)) {
    throw createError(400, "Invalid user status.");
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
    },
    profile._updateTime
  );

  await writeAdminLog(env, admin, {
    action: "USER_STATUS_UPDATED",
    targetId: uid,
    details: { status }
  });

  return { user: updated };
}

/* ---------------------------------------------------------
   ADMIN REGISTRATION PAYMENT REVIEW
--------------------------------------------------------- */

async function reviewRegistrationPayment(request, env, admin) {
  const body = await readBody(request);

  const uid = safeId(body.uid);
  const decision = safeText(body.decision, 20);

  if (!uid || !["approve", "reject"].includes(decision)) {
    throw createError(400, "Invalid payment review request.");
  }

  const payment = await getDocumentOrNull(
    env,
    "registrationPayments",
    uid
  );

  const profile = await getMemberProfile(env, uid);

  if (!payment || !profile) {
    throw createError(404, "Registration payment not found.");
  }

  if (payment.status !== "pending") {
    throw createError(409, "This payment has already been reviewed.");
  }

  const timestamp = nowISO();
  const approved = decision === "approve";

  const paymentUpdate = {
    status: approved ? "approved" : "rejected",
    reviewedAt: timestamp,
    reviewedBy: admin.email,
    updatedAt: timestamp
  };

  const profileUpdate = {
    paymentStatus: approved ? "approved" : "rejected",
    registrationStatus: approved ? "approved" : "pending",
    status: approved ? "active" : "pending",
    accountStatus: approved ? "active" : "pending",
    updatedAt: timestamp
  };

  await commitWrites(env, [
    makeUpdateWrite(
      "registrationPayments",
      uid,
      paymentUpdate,
      payment._updateTime
    ),
    makeUpdateWrite(
      "users",
      uid,
      profileUpdate,
      profile._updateTime
    )
  ]);

  await writeAdminLog(env, admin, {
    action: approved
      ? "REGISTRATION_PAYMENT_APPROVED"
      : "REGISTRATION_PAYMENT_REJECTED",
    targetId: uid,
    details: {
      amount: payment.amount,
      reference: payment.reference
    }
  });

  return {
    success: true,
    status: paymentUpdate.status,
    message: approved
      ? "Registration payment approved."
      : "Registration payment rejected."
  };
}

/* ---------------------------------------------------------
   ADMIN DEPOSIT REVIEW
--------------------------------------------------------- */

async function reviewDeposit(request, env, admin) {
  const body = await readBody(request);

  const depositId = safeId(body.depositId);
  const decision = safeText(body.decision, 20);

  if (!depositId || !["approve", "reject"].includes(decision)) {
    throw createError(400, "Invalid deposit review request.");
  }

  const deposit = await getDocumentOrNull(
    env,
    "deposits",
    depositId
  );

  if (!deposit || deposit.status !== "pending") {
    throw createError(409, "Deposit not found or already reviewed.");
  }

  const profile = await getMemberProfile(env, deposit.uid);

  if (!profile) {
    throw createError(404, "Member account not found.");
  }

  const approved = decision === "approve";
  const timestamp = nowISO();

  const writes = [
    makeUpdateWrite(
      "deposits",
      depositId,
      {
        status: approved ? "approved" : "rejected",
        reviewedAt: timestamp,
        reviewedBy: admin.email,
        updatedAt: timestamp
      },
      deposit._updateTime
    )
  ];

  if (approved) {
    writes.push(
      makeUpdateWrite(
        "users",
        deposit.uid,
        {
          cashBalance:
            safeNumber(profile.cashBalance) +
            safeNumber(deposit.amount),
          updatedAt: timestamp
        },
        profile._updateTime
      )
    );

    const transactionId = generateId("TXN");

    writes.push(
      makeCreateWrite("transactions", transactionId, {
        id: transactionId,
        uid: deposit.uid,
        type: "deposit",
        amount: deposit.amount,
        currency: "FC",
        status: "completed",
        reference: deposit.reference,
        createdAt: timestamp
      })
    );
  }

  await commitWrites(env, writes);

  await writeAdminLog(env, admin, {
    action: approved ? "DEPOSIT_APPROVED" : "DEPOSIT_REJECTED",
    targetId: depositId,
    details: { amount: deposit.amount }
  });

  return {
    success: true,
    status: approved ? "approved" : "rejected"
  };
}

/* ---------------------------------------------------------
   ADMIN WITHDRAWAL REVIEW
--------------------------------------------------------- */

async function reviewWithdrawal(request, env, admin) {
  const body = await readBody(request);

  const withdrawalId = safeId(body.withdrawalId);
  const decision = safeText(body.decision, 20);
  const transferReference = safeText(body.transferReference, 100);

  if (!withdrawalId || !["approve", "reject"].includes(decision)) {
    throw createError(400, "Invalid withdrawal review request.");
  }

  const withdrawal = await getDocumentOrNull(
    env,
    "withdrawals",
    withdrawalId
  );

  if (!withdrawal || withdrawal.status !== "pending") {
    throw createError(409, "Withdrawal not found or already reviewed.");
  }

  const profile = await getMemberProfile(env, withdrawal.uid);

  if (!profile) {
    throw createError(404, "Member account not found.");
  }

  const approved = decision === "approve";
  const timestamp = nowISO();

  if (approved && !transferReference) {
    throw createError(
      400,
      "Enter the mobile money transfer reference before marking this withdrawal as paid."
    );
  }

  const writes = [
    makeUpdateWrite(
      "withdrawals",
      withdrawalId,
      {
        status: approved ? "paid" : "rejected",
        reviewedAt: timestamp,
        reviewedBy: admin.email,
        transferReference: approved ? transferReference : null,
        updatedAt: timestamp
      },
      withdrawal._updateTime
    )
  ];

  if (!approved) {
    writes.push(
      makeUpdateWrite(
        "users",
        withdrawal.uid,
        {
          cashBalance:
            safeNumber(profile.cashBalance) +
            safeNumber(withdrawal.amount),
          updatedAt: timestamp
        },
        profile._updateTime
      )
    );
  }

  await commitWrites(env, writes);

  await writeAdminLog(env, admin, {
    action: approved
      ? "WITHDRAWAL_MARKED_PAID"
      : "WITHDRAWAL_REJECTED",
    targetId: withdrawalId,
    details: {
      amount: withdrawal.amount,
      transferReference: approved ? transferReference : null
    }
  });

  return {
    success: true,
    status: approved ? "paid" : "rejected",
    message: approved
      ? "Withdrawal marked as paid."
      : "Withdrawal rejected and balance restored."
  };
}

/* ---------------------------------------------------------
   ADMIN TASK REVIEW
--------------------------------------------------------- */

async function reviewTaskSubmission(request, env, admin) {
  const body = await readBody(request);

  const submissionId = safeId(body.submissionId);
  const decision = safeText(body.decision, 20);

  if (
    !submissionId ||
    !["approve", "reject"].includes(decision)
  ) {
    throw createError(400, "Invalid task review request.");
  }

  const submission = await getDocumentOrNull(
    env,
    "taskSubmissions",
    submissionId
  );

  if (!submission || submission.status !== "pending") {
    throw createError(409, "Task not found or already reviewed.");
  }

  const profile = await getMemberProfile(env, submission.uid);

  if (!profile) {
    throw createError(404, "Member account not found.");
  }

  const approved = decision === "approve";
  const timestamp = nowISO();

  const writes = [
    makeUpdateWrite(
      "taskSubmissions",
      submissionId,
      {
        status: approved ? "approved" : "rejected",
        reviewedAt: timestamp,
        reviewedBy: admin.email,
        updatedAt: timestamp
      },
      submission._updateTime
    )
  ];

  if (approved) {
    const points =
      safeNumber(profile.pointsBalance ?? profile.entertainmentPoints) +
      CONFIG.TASK_REWARD_POINTS;

    writes.push(
      makeUpdateWrite(
        "users",
        submission.uid,
        {
          pointsBalance: points,
          entertainmentPoints: points,
          updatedAt: timestamp
        },
        profile._updateTime
      )
    );

    const ledgerId = generateId("PTS");

    writes.push(
      makeCreateWrite("pointsLedger", ledgerId, {
        id: ledgerId,
        uid: submission.uid,
        submissionId,
        type: "task_reward",
        points: CONFIG.TASK_REWARD_POINTS,
        createdAt: timestamp
      })
    );
  }

  await commitWrites(env, writes);

  await writeAdminLog(env, admin, {
    action: approved ? "TASK_APPROVED" : "TASK_REJECTED",
    targetId: submissionId,
    details: {
      uid: submission.uid,
      points: approved ? CONFIG.TASK_REWARD_POINTS : 0
    }
  });

  return {
    success: true,
    status: approved ? "approved" : "rejected"
  };
}

/* ---------------------------------------------------------
   ADMIN DATA ROUTES
--------------------------------------------------------- */

async function getAdminCollection(env, collection) {
  const allowed = [
    "registrationPayments",
    "deposits",
    "withdrawals",
    "referrals",
    "referralCommissions",
    "notifications",
    "adminLogs",
    "tasks",
    "taskSubmissions"
  ];

  if (!allowed.includes(collection)) {
    throw createError(400, "Unsupported admin collection.");
  }

  const records = await getCollection(env, collection, 500);

  return {
    records: records.slice().reverse()
  };
}

/* ---------------------------------------------------------
   ROUTER
--------------------------------------------------------- */

async function routeRequest(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();

  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders()
    });
  }

  if (method === "GET" && path === "/health") {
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
        "deposit-requests",
        "withdrawal-requests",
        "task-submissions",
        "admin-overview",
        "admin-user-management",
        "admin-payment-review",
        "admin-deposit-review",
        "admin-withdrawal-review",
        "admin-task-review"
      ]
    });
  }

  const authUser = await authenticateRequest(request, env);

  /* MEMBER ROUTES */

  if (method === "POST" && path === "/api/member/register") {
    return success(await registerMember(request, env, authUser));
  }

  if (method === "GET" && path === "/api/member/profile") {
    return success(await getMemberProfileRoute(env, authUser));
  }

  if (method === "PATCH" && path === "/api/member/profile") {
    return success(
      await updateMemberProfileRoute(request, env, authUser)
    );
  }

  if (method === "GET" && path === "/api/member/dashboard") {
    return success(await getMemberDashboard(env, authUser));
  }

  if (method === "GET" && path === "/api/member/summary") {
    return success(await getMemberSummary(env, authUser));
  }

  if (method === "GET" && path === "/api/member/status") {
    return success(await getMemberAccountStatus(env, authUser));
  }

  if (method === "GET" && path === "/api/member/wallet") {
    return success(await getWalletSummary(env, authUser));
  }

  if (method === "GET" && path === "/api/member/transactions") {
    return success(
      await getMemberTransactionsRoute(env, authUser)
    );
  }

  if (method === "GET" && path === "/api/member/referrals") {
    return success(await getMemberReferralsRoute(env, authUser));
  }

  if (method === "GET" && path === "/api/member/tasks") {
    return success(await getMemberTasksRoute(env, authUser));
  }

  if (method === "GET" && path === "/api/member/notifications") {
    return success(
      await getMemberNotificationsRoute(env, authUser)
    );
  }

  if (method === "POST" && path === "/api/member/notifications/read") {
    const body = await readBody(request);

    return success(
      await markNotificationAsRead(env, authUser, body.notificationId)
    );
  }

  if (method === "POST" && path === "/api/member/registration-payment") {
    return success(
      await submitRegistrationPayment(request, env, authUser)
    );
  }

  if (method === "POST" && path === "/api/member/deposit") {
    return success(await submitDeposit(request, env, authUser));
  }

  if (method === "POST" && path === "/api/member/withdrawal") {
    return success(await submitWithdrawal(request, env, authUser));
  }

  if (method === "POST" && path === "/api/member/tasks/submit") {
    return success(await submitTask(request, env, authUser));
  }

  /* ADMIN ROUTES */

  if (path.startsWith("/api/admin/")) {
    const admin = await requireAdmin(authUser, env);

    if (method === "GET" && path === "/api/admin/overview") {
      return success(await getAdminOverview(env));
    }

    if (method === "GET" && path === "/api/admin/users") {
      return success(await getAdminUsers(env));
    }

    if (method === "PATCH" && path === "/api/admin/users/status") {
      return success(
        await updateAdminUserStatus(request, env, admin)
      );
    }

    if (
      method === "POST" &&
      path === "/api/admin/registration-payments/review"
    ) {
      return success(
        await reviewRegistrationPayment(request, env, admin)
      );
    }

    if (
      method === "POST" &&
      path === "/api/admin/deposits/review"
    ) {
      return success(await reviewDeposit(request, env, admin));
    }

    if (
      method === "POST" &&
      path === "/api/admin/withdrawals/review"
    ) {
      return success(await reviewWithdrawal(request, env, admin));
    }

    if (
      method === "POST" &&
      path === "/api/admin/tasks/review"
    ) {
      return success(
        await reviewTaskSubmission(request, env, admin)
      );
    }

    if (method === "GET" && path.startsWith("/api/admin/collection/")) {
      const collection = path.split("/").pop();

      return success(await getAdminCollection(env, collection));
    }
  }

  throw createError(404, "API route not found.");
}

/* ---------------------------------------------------------
   CORS
--------------------------------------------------------- */

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": CONFIG.ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

/* ---------------------------------------------------------
   WORKER ENTRY POINT
--------------------------------------------------------- */

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");

    if (
      origin &&
      origin !== CONFIG.ALLOWED_ORIGIN
    ) {
      return failure(403, "Origin not allowed.");
    }

    try {
      const response = await routeRequest(request, env);

      const headers = new Headers(response.headers);

      for (const [key, value] of Object.entries(corsHeaders())) {
        headers.set(key, value);
      }

      headers.set("X-Content-Type-Options", "nosniff");

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
      });
    } catch (error) {
      const status = Number(error.status) || 500;

      return failure(
        status,
        status < 500
          ? error.message
          : "Internal server error."
      );
    }
  }
};
