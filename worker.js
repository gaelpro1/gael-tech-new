/* =========================================================
   GAEL TECH API
   COMPLETE WORKER — VERSION 16.0
   PART 1/6
   CONFIGURATION, SECURITY & CORE UTILITIES
========================================================= */

const CONFIG = Object.freeze({

  SERVICE: "GAEL TECH API",
  VERSION: "16.0",

  ADMIN_EMAIL: "gaelmpango080@gmail.com",

  FIREBASE_PROJECT_ID: "gael-tech",

  FIREBASE_DATABASE_URL:
    "https://gael-tech-default-rtdb.europe-west1.firebasedatabase.app",

  ALLOWED_ORIGIN:
    "https://gaelpro1.github.io",

  API_PREFIX: "/api",

  REGISTRATION_FEE: 5000,

  MINIMUM_WITHDRAWAL: 10000,

  TASK_REWARD_POINTS: 50,

  DAILY_TASK_LIMIT: 3,

  REFERRAL_LEVELS: Object.freeze({
    1: 1500,
    2: 750,
    3: 300
  }),

  CURRENCY: "FC",

  COLLECTIONS: Object.freeze({

    USERS: "users",

    REFERRAL_CODES: "referralCodes",

    REGISTRATION_PAYMENTS: "registrationPayments",

    PAYMENTS: "payments",

    DEPOSITS: "deposits",

    WITHDRAWALS: "withdrawals",

    TRANSACTIONS: "transactions",

    REFERRALS: "referrals",

    REFERRAL_COMMISSIONS: "referralCommissions",

    TASKS: "tasks",

    TASK_SUBMISSIONS: "taskSubmissions",

    NOTIFICATIONS: "notifications",

    ADMIN_LOGS: "adminLogs"

  })

});


/* =========================================================
   PART 1 — GLOBAL CONSTANTS
========================================================= */

const HTTP_STATUS = Object.freeze({

  OK: 200,

  CREATED: 201,

  BAD_REQUEST: 400,

  UNAUTHORIZED: 401,

  FORBIDDEN: 403,

  NOT_FOUND: 404,

  CONFLICT: 409,

  METHOD_NOT_ALLOWED: 405,

  INTERNAL_ERROR: 500,

  SERVICE_UNAVAILABLE: 503

});


const ALLOWED_METHODS = [
  "GET",
  "POST",
  "PATCH",
  "PUT",
  "DELETE",
  "OPTIONS"
];


/* =========================================================
   PART 1 — ERROR CLASS
========================================================= */

class APIError extends Error {

  constructor(message, status = 400, code = "API_ERROR") {

    super(message);

    this.name = "APIError";

    this.status = status;

    this.code = code;

  }

}


/* =========================================================
   PART 1 — BASIC HELPERS
========================================================= */

function nowISO() {

  return new Date().toISOString();

}


function createID(prefix = "GT") {

  return prefix + "_" +
    crypto.randomUUID().replace(/-/g, "");

}


function normalizeEmail(email) {

  return String(email || "")
    .trim()
    .toLowerCase();

}


function normalizePhone(phone) {

  let value = String(phone || "")
    .replace(/[^\d+]/g, "");

  if (value.startsWith("00")) {
    value = "+" + value.slice(2);
  }

  return value;

}


function normalizeStatus(status) {

  return String(status || "pending")
    .trim()
    .toLowerCase();

}


function safeNumber(value, fallback = 0) {

  const number = Number(value);

  return Number.isFinite(number)
    ? number
    : fallback;

}


function safeString(value, fallback = "") {

  if (value === null || value === undefined) {
    return fallback;
  }

  return String(value).trim();

}


function isValidEmail(email) {

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    .test(normalizeEmail(email));

}


function isValidAmount(amount) {

  return Number.isFinite(Number(amount)) &&
    Number(amount) > 0;

}


function isObject(value) {

  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);

}


function cloneObject(value) {

  return structuredClone(value);

}


/* =========================================================
   PART 1 — RESPONSE HELPERS
========================================================= */

function jsonResponse(
  data,
  status = HTTP_STATUS.OK,
  headers = {}
) {

  return new Response(
    JSON.stringify(data),

    {
      status,

      headers: {
        "Content-Type": "application/json; charset=utf-8",

        "Cache-Control": "no-store",

        ...headers
      }

    }

  );

}


function successResponse(data = {}, status = 200) {

  return jsonResponse({

    success: true,

    ...data

  }, status);

}


function errorResponse(
  message,
  status = 400,
  code = "API_ERROR"
) {

  return jsonResponse({

    success: false,

    error: message,

    code

  }, status);

}


/* =========================================================
   PART 1 — CORS SECURITY
========================================================= */

function getCORSHeaders(request) {

  const origin = request.headers.get("Origin");

  const allowedOrigin =
    origin === CONFIG.ALLOWED_ORIGIN
      ? origin
      : CONFIG.ALLOWED_ORIGIN;

  return {

    "Access-Control-Allow-Origin": allowedOrigin,

    "Access-Control-Allow-Methods":
      ALLOWED_METHODS.join(", "),

    "Access-Control-Allow-Headers":
      "Authorization, Content-Type, Accept",

    "Access-Control-Max-Age": "86400",

    "Vary": "Origin"

  };

}


function handleOptions(request) {

  const origin = request.headers.get("Origin");

  if (
    origin &&
    origin !== CONFIG.ALLOWED_ORIGIN
  ) {

    return errorResponse(
      "Origin not allowed.",
      HTTP_STATUS.FORBIDDEN,
      "ORIGIN_FORBIDDEN"
    );

  }

  return new Response(null, {

    status: 204,

    headers: getCORSHeaders(request)

  });

}


/* =========================================================
   PART 1 — REQUEST BODY
========================================================= */

async function readJSON(request) {

  const contentType =
    request.headers.get("Content-Type") || "";

  if (!contentType.includes("application/json")) {

    throw new APIError(
      "Content-Type must be application/json.",
      HTTP_STATUS.BAD_REQUEST,
      "INVALID_CONTENT_TYPE"
    );

  }

  let body;

  try {

    body = await request.json();

  } catch {

    throw new APIError(
      "Invalid JSON request body.",
      HTTP_STATUS.BAD_REQUEST,
      "INVALID_JSON"
    );

  }

  if (!isObject(body)) {

    throw new APIError(
      "Request body must be a JSON object.",
      HTTP_STATUS.BAD_REQUEST,
      "INVALID_BODY"
    );

  }

  return body;

}


/* =========================================================
   PART 1 — AUTHORIZATION HEADER
========================================================= */

function getBearerToken(request) {

  const authorization =
    request.headers.get("Authorization") || "";

  const match = authorization.match(
    /^Bearer\s+(.+)$/i
  );

  if (!match) {

    throw new APIError(
      "Authentication token is required.",
      HTTP_STATUS.UNAUTHORIZED,
      "TOKEN_REQUIRED"
    );

  }

  const token = match[1].trim();

  if (!token || token.length < 20) {

    throw new APIError(
      "Invalid authentication token.",
      HTTP_STATUS.UNAUTHORIZED,
      "INVALID_TOKEN"
    );

  }

  return token;

}


/* =========================================================
   PART 1 — INPUT VALIDATION
========================================================= */

function requireFields(data, fields) {

  for (const field of fields) {

    if (
      data[field] === undefined ||
      data[field] === null ||
      String(data[field]).trim() === ""
    ) {

      throw new APIError(
        `Missing required field: ${field}`,
        HTTP_STATUS.BAD_REQUEST,
        "MISSING_FIELD"
      );

    }

  }

}


function validateAmount(amount, minimum = 1) {

  const value = Number(amount);

  if (
    !Number.isFinite(value) ||
    value < minimum
  ) {

    throw new APIError(
      "Invalid transaction amount.",
      HTTP_STATUS.BAD_REQUEST,
      "INVALID_AMOUNT"
    );

  }

  return value;

}


/* =========================================================
   PART 1 — DATE HELPERS
========================================================= */

function getStartOfDayUTC(date = new Date()) {

  const start = new Date(date);

  start.setUTCHours(0, 0, 0, 0);

  return start.toISOString();

}


function getEndOfDayUTC(date = new Date()) {

  const end = new Date(date);

  end.setUTCHours(23, 59, 59, 999);

  return end.toISOString();

}


function isToday(timestamp) {

  if (!timestamp) return false;

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return false;
  }

  return date.toISOString().slice(0, 10) ===
    nowISO().slice(0, 10);

}


/* =========================================================
   PART 1 — TEXT SECURITY
========================================================= */

function sanitizeText(value, maxLength = 500) {

  return String(value || "")
    .trim()
    .slice(0, maxLength);

}


function sanitizeEmail(value) {

  const email = normalizeEmail(value);

  if (!isValidEmail(email)) {

    throw new APIError(
      "Invalid email address.",
      HTTP_STATUS.BAD_REQUEST,
      "INVALID_EMAIL"
    );

  }

  return email;

}


/* =========================================================
   PART 1 — FIRESTORE DOCUMENT HELPERS
========================================================= */

function firestoreDocumentPath(collection, id) {

  if (!collection || !id) {

    throw new APIError(
      "Invalid Firestore document reference.",
      HTTP_STATUS.INTERNAL_ERROR,
      "INVALID_DOCUMENT_REFERENCE"
    );

  }

  return `projects/${CONFIG.FIREBASE_PROJECT_ID}/databases/(default)/documents/${collection}/${id}`;

}


function firestoreCollectionPath(collection) {

  if (!collection) {

    throw new APIError(
      "Invalid Firestore collection.",
      HTTP_STATUS.INTERNAL_ERROR,
      "INVALID_COLLECTION"
    );

  }

  return `projects/${CONFIG.FIREBASE_PROJECT_ID}/databases/(default)/documents/${collection}`;

}


/* =========================================================
   PART 1 — LOGGING
========================================================= */

function logInfo(event, details = {}) {

  console.log(JSON.stringify({

    level: "INFO",

    service: CONFIG.SERVICE,

    version: CONFIG.VERSION,

    event,

    timestamp: nowISO(),

    details

  }));

}


function logWarning(event, details = {}) {

  console.warn(JSON.stringify({

    level: "WARNING",

    service: CONFIG.SERVICE,

    version: CONFIG.VERSION,

    event,

    timestamp: nowISO(),

    details

  }));

}


function logError(event, error, details = {}) {

  console.error(JSON.stringify({

    level: "ERROR",

    service: CONFIG.SERVICE,

    version: CONFIG.VERSION,

    event,

    timestamp: nowISO(),

    message: error?.message || String(error),

    details

  }));

}


/* =========================================================
   PART 1 COMPLETE
   PART 2: FIREBASE AUTHENTICATION,
   SERVICE ACCOUNT & FIRESTORE CONNECTION.
   
   DO NOT ADD ANOTHER EXPORT DEFAULT HERE.
========================================================= *//* =========================================================
   GAEL TECH API — VERSION 16.0
   PART 2/6
   FIREBASE AUTHENTICATION
   SERVICE ACCOUNT
   FIRESTORE CONNECTION
========================================================= */


/* =========================================================
   PART 2 — GLOBAL AUTHENTICATION STATE
========================================================= */

let serviceAccountCache = null;

let accessTokenCache = null;

let accessTokenExpiry = 0;


/* =========================================================
   PART 2 — BASE64URL HELPERS
========================================================= */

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


/* =========================================================
   PART 2 — LOAD SERVICE ACCOUNT
========================================================= */

function getServiceAccount(env) {

  if (serviceAccountCache) {
    return serviceAccountCache;
  }

  const secret = env.FIREBASE_SERVICE_ACCOUNT;

  if (!secret) {

    throw new APIError(
      "Firebase service account is not configured.",
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      "SERVICE_ACCOUNT_MISSING"
    );

  }

  let account;

  try {

    account = typeof secret === "string"
      ? JSON.parse(secret)
      : secret;

  } catch {

    throw new APIError(
      "Firebase service account JSON is invalid.",
      HTTP_STATUS.INTERNAL_ERROR,
      "SERVICE_ACCOUNT_INVALID"
    );

  }

  if (
    !account ||
    !account.client_email ||
    !account.private_key ||
    !account.project_id
  ) {

    throw new APIError(
      "Firebase service account is incomplete.",
      HTTP_STATUS.INTERNAL_ERROR,
      "SERVICE_ACCOUNT_INCOMPLETE"
    );

  }

  if (
    account.project_id !== CONFIG.FIREBASE_PROJECT_ID
  ) {

    throw new APIError(
      "Firebase project configuration mismatch.",
      HTTP_STATUS.INTERNAL_ERROR,
      "PROJECT_MISMATCH"
    );

  }

  serviceAccountCache = account;

  return account;

}


/* =========================================================
   PART 2 — IMPORT RSA PRIVATE KEY
========================================================= */

function pemToArrayBuffer(pem) {

  const cleaned = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");

  const binary = atob(cleaned);

  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes.buffer;

}


async function importServiceAccountKey(privateKey) {

  let key;

  try {

    key = await crypto.subtle.importKey(

      "pkcs8",

      pemToArrayBuffer(privateKey),

      {
        name: "RSASSA-PKCS1-v1_5",
        hash: "SHA-256"
      },

      false,

      ["sign"]

    );

  } catch {

    throw new APIError(
      "Unable to import Firebase private key.",
      HTTP_STATUS.INTERNAL_ERROR,
      "PRIVATE_KEY_INVALID"
    );

  }

  return key;

}


/* =========================================================
   PART 2 — CREATE SERVICE ACCOUNT JWT
========================================================= */

async function createServiceAccountJWT(account) {

  const issuedAt = Math.floor(Date.now() / 1000);

  const header = {

    alg: "RS256",

    typ: "JWT"

  };

  const claims = {

    iss: account.client_email,

    scope:
      "https://www.googleapis.com/auth/datastore",

    aud: "https://oauth2.googleapis.com/token",

    iat: issuedAt,

    exp: issuedAt + 3600

  };

  const encodedHeader =
    base64UrlEncode(JSON.stringify(header));

  const encodedClaims =
    base64UrlEncode(JSON.stringify(claims));

  const unsignedToken =
    encodedHeader + "." + encodedClaims;

  const privateKey =
    await importServiceAccountKey(account.private_key);

  const signature = await crypto.subtle.sign(

    "RSASSA-PKCS1-v1_5",

    privateKey,

    new TextEncoder().encode(unsignedToken)

  );

  return unsignedToken + "." +
    base64UrlEncodeBytes(new Uint8Array(signature));

}


/* =========================================================
   PART 2 — GOOGLE OAUTH ACCESS TOKEN
========================================================= */

async function getGoogleAccessToken(env) {

  if (
    accessTokenCache &&
    Date.now() < accessTokenExpiry - 60000
  ) {

    return accessTokenCache;

  }

  const account = getServiceAccount(env);

  const assertion =
    await createServiceAccountJWT(account);

  const form = new URLSearchParams();

  form.set(
    "grant_type",
    "urn:ietf:params:oauth:grant-type:jwt-bearer"
  );

  form.set("assertion", assertion);

  const response = await fetch(

    "https://oauth2.googleapis.com/token",

    {

      method: "POST",

      headers: {

        "Content-Type":
          "application/x-www-form-urlencoded"

      },

      body: form.toString()

    }

  );

  const result = await response.json();

  if (
    !response.ok ||
    !result.access_token
  ) {

    logError(
      "GOOGLE_OAUTH_FAILED",
      new Error("Google OAuth token request failed.")
    );

    throw new APIError(
      "Unable to authenticate with Google services.",
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      "GOOGLE_AUTH_FAILED"
    );

  }

  accessTokenCache = result.access_token;

  accessTokenExpiry =
    Date.now() +
    safeNumber(result.expires_in, 3600) * 1000;

  return accessTokenCache;

}


/* =========================================================
   PART 2 — VERIFY FIREBASE ID TOKEN
========================================================= */

async function verifyFirebaseToken(token) {

  if (!token || typeof token !== "string") {

    throw new APIError(
      "Firebase authentication token is missing.",
      HTTP_STATUS.UNAUTHORIZED,
      "TOKEN_REQUIRED"
    );

  }

  const response = await fetch(

    "https://oauth2.googleapis.com/tokeninfo?id_token=" +
      encodeURIComponent(token),

    {

      method: "GET",

      headers: {
        "Accept": "application/json"
      }

    }

  );

  let payload;

  try {

    payload = await response.json();

  } catch {

    throw new APIError(
      "Firebase token verification failed.",
      HTTP_STATUS.UNAUTHORIZED,
      "TOKEN_VERIFICATION_FAILED"
    );

  }

  if (!response.ok || !payload) {

    throw new APIError(
      "Invalid or expired Firebase login session.",
      HTTP_STATUS.UNAUTHORIZED,
      "INVALID_SESSION"
    );

  }

  const now = Math.floor(Date.now() / 1000);

  if (
    payload.aud !== CONFIG.FIREBASE_PROJECT_ID
  ) {

    throw new APIError(
      "Authentication project mismatch.",
      HTTP_STATUS.UNAUTHORIZED,
      "INVALID_TOKEN_AUDIENCE"
    );

  }

  if (
    payload.iss !==
    "https://securetoken.google.com/" +
      CONFIG.FIREBASE_PROJECT_ID
  ) {

    throw new APIError(
      "Invalid Firebase token issuer.",
      HTTP_STATUS.UNAUTHORIZED,
      "INVALID_TOKEN_ISSUER"
    );

  }

  if (
    !payload.sub ||
    typeof payload.sub !== "string" ||
    payload.sub.length > 128
  ) {

    throw new APIError(
      "Invalid Firebase user identity.",
      HTTP_STATUS.UNAUTHORIZED,
      "INVALID_USER_ID"
    );

  }

  if (
    !payload.exp ||
    Number(payload.exp) <= now
  ) {

    throw new APIError(
      "Firebase login session has expired.",
      HTTP_STATUS.UNAUTHORIZED,
      "TOKEN_EXPIRED"
    );

  }

  if (
    !payload.iat ||
    Number(payload.iat) > now + 60
  ) {

    throw new APIError(
      "Invalid Firebase token timestamp.",
      HTTP_STATUS.UNAUTHORIZED,
      "INVALID_TOKEN_TIME"
    );

  }

  return {

    uid: payload.sub,

    email: normalizeEmail(payload.email),

    emailVerified:
      payload.email_verified === "true" ||
      payload.email_verified === true,

    name: safeString(payload.name),

    picture: safeString(payload.picture),

    provider: safeString(payload.firebase?.sign_in_provider),

    authTime: safeNumber(payload.auth_time),

    issuedAt: safeNumber(payload.iat),

    expiresAt: safeNumber(payload.exp)

  };

}


/* =========================================================
   PART 2 — AUTHENTICATE REQUEST
========================================================= */

async function authenticateRequest(request) {

  const token = getBearerToken(request);

  const identity =
    await verifyFirebaseToken(token);

  return identity;

}


/* =========================================================
   PART 2 — FIRESTORE REQUEST
========================================================= */

async function firestoreRequest(
  env,
  path,
  options = {}
) {

  const accessToken =
    await getGoogleAccessToken(env);

  const response = await fetch(

    "https://firestore.googleapis.com/v1/" + path,

    {

      method: options.method || "GET",

      headers: {

        "Authorization":
          "Bearer " + accessToken,

        "Content-Type":
          "application/json",

        ...(options.headers || {})

      },

      body: options.body
        ? JSON.stringify(options.body)
        : undefined

    }

  );

  let result = null;

  const textBody = await response.text();

  if (textBody) {

    try {

      result = JSON.parse(textBody);

    } catch {

      result = {
        raw: textBody
      };

    }

  }

  if (!response.ok) {

    const message =
      result?.error?.message ||
      "Firestore request failed.";

    logError(
      "FIRESTORE_REQUEST_FAILED",
      new Error(message),
      {
        method: options.method || "GET",
        status: response.status
      }
    );

    throw new APIError(
      message,
      response.status === 404
        ? HTTP_STATUS.NOT_FOUND
        : response.status === 409 ||
          response.status === 412
          ? HTTP_STATUS.CONFLICT
          : HTTP_STATUS.INTERNAL_ERROR,
      "FIRESTORE_ERROR"
    );

  }

  return result;

}


/* =========================================================
   PART 2 — GET FIRESTORE DOCUMENT
========================================================= */

async function firestoreGet(
  env,
  collection,
  id
) {

  return await firestoreRequest(

    env,

    firestoreDocumentPath(collection, id),

    {
      method: "GET"
    }

  );

}


/* =========================================================
   PART 2 — LIST FIRESTORE DOCUMENTS
========================================================= */

async function firestoreList(
  env,
  collection,
  options = {}
) {

  const pageSize = Math.min(

    Math.max(
      safeNumber(options.pageSize, 100),
      1
    ),

    500

  );

  const query = new URLSearchParams();

  query.set("pageSize", String(pageSize));

  if (options.pageToken) {

    query.set(
      "pageToken",
      options.pageToken
    );

  }

  if (options.orderBy) {

    query.set(
      "orderBy",
      options.orderBy
    );

  }

  return await firestoreRequest(

    env,

    firestoreCollectionPath(collection) +
      "?" + query.toString(),

    {
      method: "GET"
    }

  );

}


/* =========================================================
   PART 2 — CREATE FIRESTORE DOCUMENT
========================================================= */

async function firestoreCreate(
  env,
  collection,
  id,
  fields
) {

  const body = {

    fields: encodeFirestoreFields(fields)

  };

  return await firestoreRequest(

    env,

    firestoreDocumentPath(collection, id),

    {

      method: "PATCH",

      body

    }

  );

}


/* =========================================================
   PART 2 — FIRESTORE VALUE ENCODING
========================================================= */

function encodeFirestoreValue(value) {

  if (value === null || value === undefined) {

    return {
      nullValue: null
    };

  }

  if (typeof value === "string") {

    return {
      stringValue: value
    };

  }

  if (typeof value === "boolean") {

    return {
      booleanValue: value
    };

  }

  if (typeof value === "number") {

    if (!Number.isFinite(value)) {

      throw new APIError(
        "Invalid numeric Firestore value.",
        HTTP_STATUS.BAD_REQUEST,
        "INVALID_FIRESTORE_NUMBER"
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

        values: value.map(
          encodeFirestoreValue
        )

      }

    };

  }

  if (isObject(value)) {

    return {

      mapValue: {

        fields: encodeFirestoreFields(value)

      }

    };

  }

  return {
    stringValue: String(value)
  };

}


function encodeFirestoreFields(data) {

  const fields = {};

  for (const [key, value] of Object.entries(data)) {

    fields[key] =
      encodeFirestoreValue(value);

  }

  return fields;

}


/* =========================================================
   PART 2 — FIRESTORE VALUE DECODING
========================================================= */

function decodeFirestoreValue(value) {

  if (!value || typeof value !== "object") {
    return null;
  }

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

  if ("nullValue" in value) {
    return null;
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

    return decodeFirestoreFields(
      value.mapValue.fields || {}
    );

  }

  return null;

}


function decodeFirestoreFields(fields = {}) {

  const result = {};

  for (const [key, value] of Object.entries(fields)) {

    result[key] =
      decodeFirestoreValue(value);

  }

  return result;

}


/* =========================================================
   PART 2 — NORMALIZE FIRESTORE DOCUMENT
========================================================= */

function normalizeFirestoreDocument(document) {

  if (!document) {
    return null;
  }

  const name = document.name || "";

  const id = name.split("/").pop();

  return {

    id,

    ...decodeFirestoreFields(
      document.fields || {}
    )

  };

}


/* =========================================================
   PART 2 — GET USER PROFILE
========================================================= */

async function getUserProfile(env, uid) {

  try {

    const document = await firestoreGet(

      env,

      CONFIG.COLLECTIONS.USERS,

      uid

    );

    return normalizeFirestoreDocument(document);

  } catch (error) {

    if (
      error.status === HTTP_STATUS.NOT_FOUND
    ) {

      return null;

    }

    throw error;

  }

}


/* =========================================================
   PART 2 — AUTHENTICATE MEMBER
========================================================= */

async function authenticateMember(
  request,
  env
) {

  const identity =
    await authenticateRequest(request);

  const profile =
    await getUserProfile(env, identity.uid);

  if (!profile) {

    throw new APIError(
      "Member profile not found.",
      HTTP_STATUS.NOT_FOUND,
      "PROFILE_NOT_FOUND"
    );

  }

  const status =
    normalizeStatus(profile.status);

  if (
    status === "suspended" ||
    status === "blocked" ||
    status === "banned"
  ) {

    throw new APIError(
      "Your account is suspended.",
      HTTP_STATUS.FORBIDDEN,
      "ACCOUNT_SUSPENDED"
    );

  }

  return {

    ...identity,

    profile

  };

}


/* =========================================================
   PART 2 — AUTHENTICATE ADMIN
========================================================= */

async function authenticateAdmin(
  request,
  env
) {

  const identity =
    await authenticateRequest(request);

  if (
    identity.email !== CONFIG.ADMIN_EMAIL
  ) {

    throw new APIError(
      "Administrator access denied.",
      HTTP_STATUS.FORBIDDEN,
      "ADMIN_ACCESS_DENIED"
    );

  }

  const profile =
    await getUserProfile(env, identity.uid);

  if (!profile) {

    throw new APIError(
      "Administrator profile not found.",
      HTTP_STATUS.FORBIDDEN,
      "ADMIN_PROFILE_NOT_FOUND"
    );

  }

  const role =
    normalizeStatus(profile.role);

  if (role !== "admin") {

    throw new APIError(
      "Administrator role is not configured.",
      HTTP_STATUS.FORBIDDEN,
      "ADMIN_ROLE_REQUIRED"
    );

  }

  if (
    ["suspended", "blocked", "banned"].includes(
      normalizeStatus(profile.status)
    )
  ) {

    throw new APIError(
      "Administrator account is disabled.",
      HTTP_STATUS.FORBIDDEN,
      "ADMIN_ACCOUNT_DISABLED"
    );

  }

  return {

    ...identity,

    profile

  };

}


/* =========================================================
   PART 2 COMPLETE

   PART 3:
   FIRESTORE ATOMIC WRITES,
   TRANSACTIONS,
   PRECONDITIONS,
   USER AND ADMIN DATA HELPERS.

   DO NOT CLOSE THE WORKER HERE.
========================================================= *//* =========================================================
   GAEL TECH API — VERSION 16.0
   PART 3/6
   FIRESTORE ATOMIC TRANSACTIONS
   SAFE DATABASE OPERATIONS
   BALANCE PROTECTION
========================================================= */


/* =========================================================
   PART 3 — FIRESTORE DOCUMENT REFERENCES
========================================================= */

function firestoreRelativePath(collection, id) {

  if (
    !collection ||
    !id ||
    String(collection).includes("/") ||
    String(id).includes("/")
  ) {

    throw new APIError(
      "Invalid Firestore document path.",
      400,
      "INVALID_DOCUMENT_PATH"
    );

  }

  return (
    `projects/${CONFIG.FIREBASE_PROJECT_ID}` +
    `/databases/(default)/documents/` +
    `${collection}/${id}`
  );

}


function firestoreCommitPath() {

  return (
    `projects/${CONFIG.FIREBASE_PROJECT_ID}` +
    `/databases/(default)/documents:commit`
  );

}


/* =========================================================
   PART 3 — FIRESTORE ATOMIC COMMIT
========================================================= */

async function firestoreCommit(env, writes) {

  if (
    !Array.isArray(writes) ||
    writes.length === 0
  ) {

    throw new APIError(
      "Firestore transaction has no operations.",
      400,
      "EMPTY_TRANSACTION"
    );

  }

  if (writes.length > 400) {

    throw new APIError(
      "Firestore transaction contains too many operations.",
      400,
      "TRANSACTION_TOO_LARGE"
    );

  }

  const body = {

    writes

  };

  return await firestoreRequest(

    env,

    firestoreCommitPath(),

    {

      method: "POST",

      body

    }

  );

}


/* =========================================================
   PART 3 — CREATE DOCUMENT WITHOUT OVERWRITING
========================================================= */

async function firestoreCreateOnly(
  env,
  collection,
  id,
  data
) {

  const path =
    firestoreRelativePath(collection, id);

  const result = await firestoreCommit(

    env,

    [

      {

        update: {

          name: path,

          fields: encodeFirestoreFields(data)

        },

        currentDocument: {

          exists: false

        }

      }

    ]

  );

  return result;

}


/* =========================================================
   PART 3 — UPDATE DOCUMENT WITH PRECONDITION
========================================================= */

async function firestoreUpdateIfUnchanged(
  env,
  collection,
  id,
  data,
  updateTime
) {

  if (!updateTime) {

    throw new APIError(
      "Firestore update time is required.",
      400,
      "UPDATE_TIME_REQUIRED"
    );

  }

  const path =
    firestoreRelativePath(collection, id);

  const updateMask = Object.keys(data)
    .map(key => ({
      fieldPath: key
    }));

  if (updateMask.length === 0) {

    throw new APIError(
      "No fields supplied for update.",
      400,
      "EMPTY_UPDATE"
    );

  }

  return await firestoreCommit(

    env,

    [

      {

        update: {

          name: path,

          fields: encodeFirestoreFields(data)

        },

        updateMask,

        currentDocument: {

          updateTime

        }

      }

    ]

  );

}


/* =========================================================
   PART 3 — DELETE DOCUMENT WITH PRECONDITION
========================================================= */

async function firestoreDeleteIfUnchanged(
  env,
  collection,
  id,
  updateTime
) {

  if (!updateTime) {

    throw new APIError(
      "Firestore update time is required.",
      400,
      "UPDATE_TIME_REQUIRED"
    );

  }

  return await firestoreCommit(

    env,

    [

      {

        delete:
          firestoreRelativePath(collection, id),

        currentDocument: {

          updateTime

        }

      }

    ]

  );

}


/* =========================================================
   PART 3 — GET DOCUMENT WITH METADATA
========================================================= */

async function firestoreGetWithMetadata(
  env,
  collection,
  id
) {

  const document = await firestoreGet(
    env,
    collection,
    id
  );

  return {

    data: normalizeFirestoreDocument(document),

    updateTime: document.updateTime || null,

    createTime: document.createTime || null

  };

}


/* =========================================================
   PART 3 — SAFE DOCUMENT UPDATE
========================================================= */

async function firestoreSafeUpdate(
  env,
  collection,
  id,
  changes
) {

  const current = await firestoreGetWithMetadata(
    env,
    collection,
    id
  );

  if (!current.data) {

    throw new APIError(
      "Document not found.",
      404,
      "DOCUMENT_NOT_FOUND"
    );

  }

  return await firestoreUpdateIfUnchanged(

    env,

    collection,

    id,

    changes,

    current.updateTime

  );

}


/* =========================================================
   PART 3 — SAFE DOCUMENT CREATION
========================================================= */

async function firestoreSafeCreate(
  env,
  collection,
  id,
  data
) {

  try {

    await firestoreCreateOnly(
      env,
      collection,
      id,
      data
    );

    return {

      success: true,

      id

    };

  } catch (error) {

    if (
      error.status === 409 ||
      error.status === 412
    ) {

      throw new APIError(
        "This record already exists.",
        409,
        "DOCUMENT_ALREADY_EXISTS"
      );

    }

    throw error;

  }

}


/* =========================================================
   PART 3 — PAGINATED COLLECTION RETRIEVAL
========================================================= */

async function firestoreGetAll(
  env,
  collection,
  maximumDocuments = 2000
) {

  const limit = Math.min(
    Math.max(
      safeNumber(maximumDocuments, 2000),
      1
    ),
    5000
  );

  const documents = [];

  let pageToken = null;

  let pages = 0;

  while (documents.length < limit) {

    const remaining = limit - documents.length;

    const result = await firestoreList(

      env,

      collection,

      {

        pageSize: Math.min(500, remaining),

        pageToken

      }

    );

    const batch = result.documents || [];

    for (const document of batch) {

      documents.push(
        normalizeFirestoreDocument(document)
      );

      if (documents.length >= limit) {
        break;
      }

    }

    pageToken = result.nextPageToken || null;

    pages++;

    if (!pageToken || batch.length === 0) {
      break;
    }

    if (pages >= 20) {
      break;
    }

  }

  return documents;

}


/* =========================================================
   PART 3 — FIND DOCUMENT BY ID
========================================================= */

async function findFirestoreDocument(
  env,
  collection,
  id
) {

  if (!id) {
    return null;
  }

  try {

    const document = await firestoreGet(
      env,
      collection,
      id
    );

    return normalizeFirestoreDocument(document);

  } catch (error) {

    if (error.status === 404) {
      return null;
    }

    throw error;

  }

}


/* =========================================================
   PART 3 — SAFE BALANCE VALIDATION
========================================================= */

function getUserBalance(profile) {

  return Math.max(
    0,
    safeNumber(profile.cashBalance, 0)
  );

}


function getReferralBalance(profile) {

  return Math.max(
    0,
    safeNumber(profile.referralBalance, 0)
  );

}


function getEntertainmentPoints(profile) {

  return Math.max(
    0,
    safeNumber(profile.entertainmentPoints, 0)
  );

}


function validateBalanceMutation(
  currentBalance,
  change
) {

  const balance = safeNumber(currentBalance);

  const amount = safeNumber(change);

  if (
    !Number.isFinite(balance) ||
    !Number.isFinite(amount)
  ) {

    throw new APIError(
      "Invalid balance calculation.",
      400,
      "INVALID_BALANCE"
    );

  }

  const updated = balance + amount;

  if (updated < 0) {

    throw new APIError(
      "Insufficient available balance.",
      409,
      "INSUFFICIENT_BALANCE"
    );

  }

  if (!Number.isSafeInteger(updated)) {

    throw new APIError(
      "Balance exceeds the supported limit.",
      400,
      "BALANCE_LIMIT_EXCEEDED"
    );

  }

  return updated;

}


/* =========================================================
   PART 3 — CREATE TRANSACTION RECORD
========================================================= */

function buildTransactionRecord({

  uid,

  type,

  amount,

  status = "completed",

  description = "",

  reference = null,

  relatedId = null

}) {

  if (!uid || !type) {

    throw new APIError(
      "Transaction identity is incomplete.",
      400,
      "INVALID_TRANSACTION"
    );

  }

  const value = validateAmount(amount);

  return {

    uid,

    type: sanitizeText(type, 60),

    amount: value,

    currency: CONFIG.CURRENCY,

    status: normalizeStatus(status),

    description: sanitizeText(
      description,
      500
    ),

    reference: reference
      ? sanitizeText(reference, 150)
      : null,

    relatedId: relatedId || null,

    createdAt: nowISO()

  };

}


/* =========================================================
   PART 3 — BUILD ATOMIC BALANCE CREDIT
========================================================= */

function buildBalanceCreditWrites({

  uid,

  currentProfile,

  amount,

  transactionId,

  description,

  type = "credit"

}) {

  const value = validateAmount(amount);

  const currentBalance =
    getUserBalance(currentProfile);

  const newBalance =
    validateBalanceMutation(
      currentBalance,
      value
    );

  const profilePath =
    firestoreRelativePath(
      CONFIG.COLLECTIONS.USERS,
      uid
    );

  const transactionPath =
    firestoreRelativePath(
      CONFIG.COLLECTIONS.TRANSACTIONS,
      transactionId
    );

  return [

    {

      update: {

        name: profilePath,

        fields: encodeFirestoreFields({

          cashBalance: newBalance,

          updatedAt: nowISO()

        })

      },

      updateMask: [

        { fieldPath: "cashBalance" },

        { fieldPath: "updatedAt" }

      ],

      currentDocument: {

        exists: true

      }

    },

    {

      update: {

        name: transactionPath,

        fields: encodeFirestoreFields({

          ...buildTransactionRecord({

            uid,

            type,

            amount: value,

            description

          })

        })

      },

      currentDocument: {

        exists: false

      }

    }

  ];

}


/* =========================================================
   PART 3 — BUILD ATOMIC BALANCE DEBIT
========================================================= */

function buildBalanceDebitWrites({

  uid,

  currentProfile,

  amount,

  transactionId,

  description,

  type = "debit"

}) {

  const value = validateAmount(amount);

  const currentBalance =
    getUserBalance(currentProfile);

  const newBalance =
    validateBalanceMutation(
      currentBalance,
      -value
    );

  const profilePath =
    firestoreRelativePath(
      CONFIG.COLLECTIONS.USERS,
      uid
    );

  const transactionPath =
    firestoreRelativePath(
      CONFIG.COLLECTIONS.TRANSACTIONS,
      transactionId
    );

  return [

    {

      update: {

        name: profilePath,

        fields: encodeFirestoreFields({

          cashBalance: newBalance,

          updatedAt: nowISO()

        })

      },

      updateMask: [

        { fieldPath: "cashBalance" },

        { fieldPath: "updatedAt" }

      ],

      currentDocument: {

        exists: true

      }

    },

    {

      update: {

        name: transactionPath,

        fields: encodeFirestoreFields({

          ...buildTransactionRecord({

            uid,

            type,

            amount: value,

            description

          })

        })

      },

      currentDocument: {

        exists: false

      }

    }

  ];

}


/* =========================================================
   PART 3 — ATOMIC BALANCE OPERATION
========================================================= */

async function applyBalanceOperation(
  env,
  options
) {

  const {

    uid,

    amount,

    direction,

    description,

    type

  } = options;

  if (!uid) {

    throw new APIError(
      "User ID is required.",
      400,
      "UID_REQUIRED"
    );

  }

  const current =
    await firestoreGetWithMetadata(

      env,

      CONFIG.COLLECTIONS.USERS,

      uid

    );

  if (!current.data) {

    throw new APIError(
      "User profile not found.",
      404,
      "USER_NOT_FOUND"
    );

  }

  const transactionId = createID("TX");

  const writes = direction === "debit"

    ? buildBalanceDebitWrites({

        uid,

        currentProfile: current.data,

        amount,

        transactionId,

        description,

        type

      })

    : buildBalanceCreditWrites({

        uid,

        currentProfile: current.data,

        amount,

        transactionId,

        description,

        type

      });

  // Protect against concurrent balance changes.

  writes[0].currentDocument = {

    updateTime: current.updateTime

  };

  await firestoreCommit(env, writes);

  return {

    success: true,

    transactionId,

    amount: Number(amount),

    direction,

    currency: CONFIG.CURRENCY

  };

}


/* =========================================================
   PART 3 — ATOMIC POINTS CREDIT
========================================================= */

async function creditEntertainmentPoints(

  env,

  uid,

  points,

  relatedId

) {

  const amount = safeNumber(points);

  if (
    !Number.isSafeInteger(amount) ||
    amount <= 0
  ) {

    throw new APIError(
      "Invalid entertainment points.",
      400,
      "INVALID_POINTS"
    );

  }

  const current =
    await firestoreGetWithMetadata(

      env,

      CONFIG.COLLECTIONS.USERS,

      uid

    );

  if (!current.data) {

    throw new APIError(
      "User profile not found.",
      404,
      "USER_NOT_FOUND"
    );

  }

  const currentPoints =
    getEntertainmentPoints(current.data);

  const updatedPoints =
    currentPoints + amount;

  if (!Number.isSafeInteger(updatedPoints)) {

    throw new APIError(
      "Points limit exceeded.",
      400,
      "POINTS_LIMIT_EXCEEDED"
    );

  }

  const transactionId =
    createID("POINTS");

  const userPath =
    firestoreRelativePath(
      CONFIG.COLLECTIONS.USERS,
      uid
    );

  const ledgerPath =
    firestoreRelativePath(
      CONFIG.COLLECTIONS.TRANSACTIONS,
      transactionId
    );

  await firestoreCommit(

    env,

    [

      {

        update: {

          name: userPath,

          fields: encodeFirestoreFields({

            entertainmentPoints: updatedPoints,

            updatedAt: nowISO()

          })

        },

        updateMask: [

          { fieldPath: "entertainmentPoints" },

          { fieldPath: "updatedAt" }

        ],

        currentDocument: {

          updateTime: current.updateTime

        }

      },

      {

        update: {

          name: ledgerPath,

          fields: encodeFirestoreFields({

            uid,

            type: "entertainment_points",

            points: amount,

            relatedId: relatedId || null,

            createdAt: nowISO()

          })

        },

        currentDocument: {

          exists: false

        }

      }

    ]

  );

  return {

    success: true,

    pointsAdded: amount,

    totalPoints: updatedPoints,

    transactionId

  };

}


/* =========================================================
   PART 3 — ACCOUNT STATUS VALIDATION
========================================================= */

function validateAccountActivation(profile) {

  const paymentStatus =
    normalizeStatus(profile.paymentStatus);

  const registrationStatus =
    normalizeStatus(profile.registrationStatus);

  if (paymentStatus !== "approved") {

    throw new APIError(
      "Registration payment must be approved first.",
      409,
      "PAYMENT_NOT_APPROVED"
    );

  }

  if (registrationStatus !== "approved") {

    throw new APIError(
      "Registration must be approved first.",
      409,
      "REGISTRATION_NOT_APPROVED"
    );

  }

  return true;

}


/* =========================================================
   PART 3 — GENERATE REFERRAL CODE
========================================================= */

function generateReferralCode() {

  const alphabet =
    "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  const random = new Uint8Array(10);

  crypto.getRandomValues(random);

  let code = "GT";

  for (const value of random) {

    code += alphabet[
      value % alphabet.length
    ];

  }

  return code;

}


/* =========================================================
   PART 3 — VALIDATE REFERRAL CODE FORMAT
========================================================= */

function validateReferralCode(code) {

  const value = String(code || "")
    .trim()
    .toUpperCase();

  if (!/^GT[A-Z0-9]{10}$/.test(value)) {

    throw new APIError(
      "Invalid referral code.",
      400,
      "INVALID_REFERRAL_CODE"
    );

  }

  return value;

}


/* =========================================================
   PART 3 — PART 3 COMPLETE

   PART 4:
   MEMBER REGISTRATION,
   MEMBER PROFILE,
   REFERRAL SYSTEM,
   REGISTRATION PAYMENT,
   DEPOSIT AND WITHDRAWAL REQUESTS.

   DO NOT ADD ANOTHER EXPORT DEFAULT HERE.
========================================================= *//* =========================================================
   GAEL TECH API — VERSION 16.0
   PART 4/6
   MEMBER SYSTEM
   REGISTRATION
   REFERRALS
   PAYMENTS
   DEPOSITS
   WITHDRAWALS
========================================================= */


/* =========================================================
   PART 4 — MEMBER REGISTRATION
========================================================= */

async function registerMember(request, env) {

  const identity = await authenticateRequest(request);

  const body = await readJSON(request);

  requireFields(body, [
    "fullName",
    "phone"
  ]);

  const uid = identity.uid;

  const email = identity.email;

  if (!email || !isValidEmail(email)) {

    throw new APIError(
      "A valid Firebase email account is required.",
      400,
      "EMAIL_REQUIRED"
    );

  }

  const fullName = sanitizeText(
    body.fullName,
    100
  );

  const phone = normalizePhone(body.phone);

  if (fullName.length < 2) {

    throw new APIError(
      "Please provide your full name.",
      400,
      "INVALID_NAME"
    );

  }

  if (phone.length < 8 || phone.length > 16) {

    throw new APIError(
      "Invalid phone number.",
      400,
      "INVALID_PHONE"
    );

  }

  const existingProfile = await getUserProfile(
    env,
    uid
  );

  if (existingProfile) {

    throw new APIError(
      "This account is already registered.",
      409,
      "ACCOUNT_ALREADY_REGISTERED"
    );

  }

  // Check whether the phone number is already registered.

  const users = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.USERS,
    5000
  );

  const duplicatePhone = users.find(user =>
    normalizePhone(user.phone) === phone
  );

  if (duplicatePhone) {

    throw new APIError(
      "This phone number is already registered.",
      409,
      "PHONE_ALREADY_REGISTERED"
    );

  }

  // Resolve optional sponsor.

  let sponsor = null;

  let referralCode = null;

  if (body.referralCode) {

    referralCode = validateReferralCode(
      body.referralCode
    );

    const referralRecord = await findFirestoreDocument(
      env,
      CONFIG.COLLECTIONS.REFERRAL_CODES,
      referralCode
    );

    if (!referralRecord) {

      throw new APIError(
        "Referral code does not exist.",
        404,
        "REFERRAL_CODE_NOT_FOUND"
      );

    }

    if (referralRecord.uid === uid) {

      throw new APIError(
        "You cannot use your own referral code.",
        400,
        "SELF_REFERRAL"
      );

    }

    sponsor = referralRecord.uid;

    const sponsorProfile = await getUserProfile(
      env,
      sponsor
    );

    if (!sponsorProfile) {

      throw new APIError(
        "Referral account does not exist.",
        404,
        "SPONSOR_NOT_FOUND"
      );

    }

    if (
      normalizeStatus(sponsorProfile.status) !== "active"
    ) {

      throw new APIError(
        "This referral account is not active.",
        409,
        "SPONSOR_NOT_ACTIVE"
      );

    }

  }

  const generatedCode = generateReferralCode();

  const profile = {

    uid,

    fullName,

    name: fullName,

    email,

    phone,

    role: "member",

    status: "pending",

    accountStatus: "pending",

    paymentStatus: "pending",

    registrationStatus: "pending",

    registrationFee: CONFIG.REGISTRATION_FEE,

    currency: CONFIG.CURRENCY,

    referralCode: generatedCode,

    sponsorUid: sponsor,

    cashBalance: 0,

    referralBalance: 0,

    entertainmentPoints: 0,

    totalReferrals: 0,

    createdAt: nowISO(),

    updatedAt: nowISO()

  };

  const userPath = firestoreRelativePath(
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  const referralPath = firestoreRelativePath(
    CONFIG.COLLECTIONS.REFERRAL_CODES,
    generatedCode
  );

  const writes = [

    {

      update: {

        name: userPath,

        fields: encodeFirestoreFields(profile)

      },

      currentDocument: {

        exists: false

      }

    },

    {

      update: {

        name: referralPath,

        fields: encodeFirestoreFields({

          uid,

          code: generatedCode,

          createdAt: nowISO()

        })

      },

      currentDocument: {

        exists: false

      }

    }

  ];

  if (sponsor) {

    const referralId = createID("REF");

    writes.push({

      update: {

        name: firestoreRelativePath(
          CONFIG.COLLECTIONS.REFERRALS,
          referralId
        ),

        fields: encodeFirestoreFields({

          referralId,

          sponsorUid: sponsor,

          referredUid: uid,

          referralCode,

          status: "pending",

          createdAt: nowISO()

        })

      },

      currentDocument: {

        exists: false

      }

    });

  }

  await firestoreCommit(env, writes);

  logInfo("MEMBER_REGISTERED", {
    uid
  });

  return successResponse({

    message: "Registration completed successfully.",

    user: profile,

    registrationFee: CONFIG.REGISTRATION_FEE,

    currency: CONFIG.CURRENCY

  }, 201);

}


/* =========================================================
   PART 4 — GET MEMBER PROFILE
========================================================= */

async function getMemberProfile(request, env) {

  const member = await authenticateMember(
    request,
    env
  );

  return successResponse({

    user: member.profile

  });

}


/* =========================================================
   PART 4 — UPDATE MEMBER PROFILE
========================================================= */

async function updateMemberProfile(request, env) {

  const member = await authenticateMember(
    request,
    env
  );

  const body = await readJSON(request);

  const changes = {};

  if (body.fullName !== undefined) {

    const fullName = sanitizeText(
      body.fullName,
      100
    );

    if (fullName.length < 2) {

      throw new APIError(
        "Invalid full name.",
        400,
        "INVALID_NAME"
      );

    }

    changes.fullName = fullName;

    changes.name = fullName;

  }

  if (body.phone !== undefined) {

    const phone = normalizePhone(body.phone);

    if (phone.length < 8 || phone.length > 16) {

      throw new APIError(
        "Invalid phone number.",
        400,
        "INVALID_PHONE"
      );

    }

    const users = await firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.USERS,
      5000
    );

    const duplicate = users.find(user =>
      user.uid !== member.uid &&
      normalizePhone(user.phone) === phone
    );

    if (duplicate) {

      throw new APIError(
        "This phone number is already in use.",
        409,
        "PHONE_ALREADY_REGISTERED"
      );

    }

    changes.phone = phone;

  }

  if (Object.keys(changes).length === 0) {

    throw new APIError(
      "No valid profile changes supplied.",
      400,
      "EMPTY_PROFILE_UPDATE"
    );

  }

  changes.updatedAt = nowISO();

  await firestoreSafeUpdate(
    env,
    CONFIG.COLLECTIONS.USERS,
    member.uid,
    changes
  );

  return successResponse({

    message: "Profile updated successfully.",

    changes

  });

}


/* =========================================================
   PART 4 — MEMBER DASHBOARD
========================================================= */

async function getMemberDashboard(request, env) {

  const member = await authenticateMember(
    request,
    env
  );

  const profile = member.profile;

  const tasks = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASKS,
    500
  );

  const referrals = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.REFERRALS,
    5000
  );

  const today = nowISO().slice(0, 10);

  const submissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    5000
  );

  const todaySubmissions = submissions.filter(item =>

    item.uid === member.uid &&

    String(item.createdAt || "").slice(0, 10) === today

  );

  const memberReferrals = referrals.filter(item =>
    item.sponsorUid === member.uid
  );

  const activeTasks = tasks.filter(task =>
    normalizeStatus(task.status) === "active"
  );

  return successResponse({

    user: profile,

    wallet: {

      cashBalance: getUserBalance(profile),

      referralBalance: getReferralBalance(profile),

      entertainmentPoints:
        getEntertainmentPoints(profile),

      currency: CONFIG.CURRENCY

    },

    referrals: {

      total: memberReferrals.length,

      active: memberReferrals.filter(item =>
        normalizeStatus(item.status) === "active"
      ).length

    },

    tasks: {

      available: activeTasks.length,

      submittedToday: todaySubmissions.length,

      dailyLimit: CONFIG.DAILY_TASK_LIMIT,

      rewardPerTask: CONFIG.TASK_REWARD_POINTS

    }

  });

}


/* =========================================================
   PART 4 — REGISTRATION PAYMENT REQUEST
========================================================= */

async function createRegistrationPayment(request, env) {

  const member = await authenticateMember(
    request,
    env
  );

  const body = await readJSON(request);

  requireFields(body, [
    "method",
    "transactionReference"
  ]);

  const profile = member.profile;

  if (
    normalizeStatus(profile.paymentStatus) === "approved"
  ) {

    throw new APIError(
      "Registration payment is already approved.",
      409,
      "PAYMENT_ALREADY_APPROVED"
    );

  }

  const allowedMethods = [

    "airtel money",

    "m-pesa",

    "orange money",

    "afrimoney"

  ];

  const method = sanitizeText(
    body.method,
    40
  ).toLowerCase();

  if (!allowedMethods.includes(method)) {

    throw new APIError(
      "Unsupported payment method.",
      400,
      "INVALID_PAYMENT_METHOD"
    );

  }

  const reference = sanitizeText(
    body.transactionReference,
    150
  );

  if (reference.length < 4) {

    throw new APIError(
      "Invalid transaction reference.",
      400,
      "INVALID_PAYMENT_REFERENCE"
    );

  }

  const existingPayments = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
    5000
  );

  const duplicate = existingPayments.find(payment =>

    payment.transactionReference === reference &&

    normalizeStatus(payment.status) !== "rejected"

  );

  if (duplicate) {

    throw new APIError(
      "This payment reference has already been submitted.",
      409,
      "DUPLICATE_PAYMENT_REFERENCE"
    );

  }

  const paymentId = createID("REGPAY");

  const payment = {

    paymentId,

    uid: member.uid,

    fullName: profile.fullName,

    email: member.email,

    phone: profile.phone,

    amount: CONFIG.REGISTRATION_FEE,

    currency: CONFIG.CURRENCY,

    method,

    transactionReference: reference,

    status: "pending",

    createdAt: nowISO(),

    updatedAt: nowISO()

  };

  await firestoreSafeCreate(

    env,

    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,

    paymentId,

    payment

  );

  return successResponse({

    message: "Registration payment submitted for review.",

    payment

  }, 201);

}


/* =========================================================
   PART 4 — MEMBER REFERRALS
========================================================= */

async function getMemberReferrals(request, env) {

  const member = await authenticateMember(
    request,
    env
  );

  const referrals = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.REFERRALS,
    5000
  );

  const commissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS,
    5000
  );

  const ownReferrals = referrals.filter(item =>
    item.sponsorUid === member.uid
  );

  const ownCommissions = commissions.filter(item =>
    item.sponsorUid === member.uid
  );

  const totalEarnings = ownCommissions.reduce(
    (sum, item) =>
      sum + safeNumber(item.amount),
    0
  );

  return successResponse({

    referralCode: member.profile.referralCode,

    referrals: ownReferrals,

    commissions: ownCommissions,

    summary: {

      totalReferrals: ownReferrals.length,

      activeReferrals: ownReferrals.filter(item =>
        normalizeStatus(item.status) === "active"
      ).length,

      totalEarnings

    }

  });

}


/* =========================================================
   PART 4 — CREATE DEPOSIT REQUEST
========================================================= */

async function createDepositRequest(request, env) {

  const member = await authenticateMember(
    request,
    env
  );

  const body = await readJSON(request);

  requireFields(body, [
    "amount",
    "method",
    "transactionReference"
  ]);

  const amount = validateAmount(
    body.amount,
    1
  );

  const method = sanitizeText(
    body.method,
    40
  ).toLowerCase();

  const allowedMethods = [

    "airtel money",

    "m-pesa",

    "orange money",

    "afrimoney"

  ];

  if (!allowedMethods.includes(method)) {

    throw new APIError(
      "Unsupported deposit method.",
      400,
      "INVALID_PAYMENT_METHOD"
    );

  }

  const reference = sanitizeText(
    body.transactionReference,
    150
  );

  if (reference.length < 4) {

    throw new APIError(
      "Invalid transaction reference.",
      400,
      "INVALID_PAYMENT_REFERENCE"
    );

  }

  const deposits = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.DEPOSITS,
    5000
  );

  const duplicate = deposits.find(item =>

    item.transactionReference === reference &&

    normalizeStatus(item.status) !== "rejected"

  );

  if (duplicate) {

    throw new APIError(
      "This transaction reference has already been submitted.",
      409,
      "DUPLICATE_DEPOSIT_REFERENCE"
    );

  }

  const depositId = createID("DEP");

  const deposit = {

    depositId,

    uid: member.uid,

    fullName: member.profile.fullName,

    amount,

    currency: CONFIG.CURRENCY,

    method,

    transactionReference: reference,

    status: "pending",

    createdAt: nowISO(),

    updatedAt: nowISO()

  };

  await firestoreSafeCreate(

    env,

    CONFIG.COLLECTIONS.DEPOSITS,

    depositId,

    deposit

  );

  return successResponse({

    message: "Deposit submitted for administrator review.",

    deposit

  }, 201);

}


/* =========================================================
   PART 4 — CREATE WITHDRAWAL REQUEST
========================================================= */

async function createWithdrawalRequest(request, env) {

  const member = await authenticateMember(
    request,
    env
  );

  const body = await readJSON(request);

  requireFields(body, [
    "amount",
    "method",
    "phone"
  ]);

  const amount = validateAmount(
    body.amount,
    CONFIG.MINIMUM_WITHDRAWAL
  );

  const method = sanitizeText(
    body.method,
    40
  ).toLowerCase();

  const allowedMethods = [

    "airtel money",

    "m-pesa",

    "orange money",

    "afrimoney"

  ];

  if (!allowedMethods.includes(method)) {

    throw new APIError(
      "Unsupported withdrawal method.",
      400,
      "INVALID_PAYMENT_METHOD"
    );

  }

  const phone = normalizePhone(body.phone);

  if (phone.length < 8 || phone.length > 16) {

    throw new APIError(
      "Invalid withdrawal phone number.",
      400,
      "INVALID_PHONE"
    );

  }

  const current = await firestoreGetWithMetadata(

    env,

    CONFIG.COLLECTIONS.USERS,

    member.uid

  );

  const profile = current.data;

  if (
    normalizeStatus(profile.paymentStatus) !== "approved" ||
    normalizeStatus(profile.registrationStatus) !== "approved" ||
    normalizeStatus(profile.status) !== "active"
  ) {

    throw new APIError(
      "Your account is not eligible for withdrawals.",
      403,
      "ACCOUNT_NOT_ELIGIBLE"
    );

  }

  const balance = getUserBalance(profile);

  if (balance < amount) {

    throw new APIError(
      "Insufficient wallet balance.",
      409,
      "INSUFFICIENT_BALANCE"
    );

  }

  const withdrawalId = createID("WD");

  const updatedBalance = balance - amount;

  const withdrawal = {

    withdrawalId,

    uid: member.uid,

    fullName: profile.fullName,

    amount,

    currency: CONFIG.CURRENCY,

    method,

    phone,

    status: "pending",

    createdAt: nowISO(),

    updatedAt: nowISO()

  };

  const transactionId = createID("TX");

  const writes = [

    {

      update: {

        name: firestoreRelativePath(
          CONFIG.COLLECTIONS.USERS,
          member.uid
        ),

        fields: encodeFirestoreFields({

          cashBalance: updatedBalance,

          updatedAt: nowISO()

        })

      },

      updateMask: [

        { fieldPath: "cashBalance" },

        { fieldPath: "updatedAt" }

      ],

      currentDocument: {

        updateTime: current.updateTime

      }

    },

    {

      update: {

        name: firestoreRelativePath(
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

        name: firestoreRelativePath(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),

        fields: encodeFirestoreFields({

          uid: member.uid,

          type: "withdrawal",

          amount,

          currency: CONFIG.CURRENCY,

          status: "pending",

          relatedId: withdrawalId,

          description: "Withdrawal request",

          createdAt: nowISO()

        })

      },

      currentDocument: {

        exists: false

      }

    }

  ];

  await firestoreCommit(env, writes);

  return successResponse({

    message: "Withdrawal request submitted successfully.",

    withdrawal,

    remainingBalance: updatedBalance

  }, 201);

}


/* =========================================================
   PART 4 — MEMBER TRANSACTION HISTORY
========================================================= */

async function getMemberTransactions(request, env) {

  const member = await authenticateMember(
    request,
    env
  );

  const transactions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TRANSACTIONS,
    5000
  );

  const ownTransactions = transactions

    .filter(item => item.uid === member.uid)

    .sort((a, b) =>
      String(b.createdAt || "")
        .localeCompare(String(a.createdAt || ""))
    );

  return successResponse({

    transactions: ownTransactions,

    total: ownTransactions.length

  });

}


/* =========================================================
   PART 4 — MEMBER NOTIFICATIONS
========================================================= */

async function getMemberNotifications(request, env) {

  const member = await authenticateMember(
    request,
    env
  );

  const notifications = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    1000
  );

  const visible = notifications.filter(item =>

    item.audience === "all" ||

    item.uid === member.uid

  );

  visible.sort((a, b) =>
    String(b.createdAt || "")
      .localeCompare(String(a.createdAt || ""))
  );

  return successResponse({

    notifications: visible

  });

}


/* =========================================================
   PART 4 — PART COMPLETE

   PART 5:
   ADMIN OVERVIEW
   ADMIN USER MANAGEMENT
   REGISTRATION PAYMENT REVIEW
   DEPOSIT REVIEW
   WITHDRAWAL REVIEW
   REFERRAL COMMISSIONS
   TASK MANAGEMENT
========================================================= *//* =========================================================
   GAEL TECH API — VERSION 16.0
   PART 5/6
   ADMIN MANAGEMENT
   REGISTRATION PAYMENTS
   DEPOSITS
   WITHDRAWALS
   REFERRALS
   TASK MANAGEMENT
========================================================= */


/* =========================================================
   PART 5 — ADMIN COLLECTION HELPER
========================================================= */

async function adminGetCollection(
  request,
  env,
  collection
) {

  await authenticateAdmin(request, env);

  const records = await firestoreGetAll(
    env,
    collection,
    5000
  );

  return records;

}


function sortNewest(records) {

  return records.sort((a, b) =>
    String(b.createdAt || "")
      .localeCompare(String(a.createdAt || ""))
  );

}


function getRecordId(record) {

  return (
    record.id ||
    record.uid ||
    record.paymentId ||
    record.depositId ||
    record.withdrawalId ||
    record.taskId ||
    record.submissionId ||
    record.referralId ||
    record.commissionId ||
    null
  );

}


/* =========================================================
   PART 5 — ADMIN OVERVIEW
========================================================= */

async function getAdminOverview(request, env) {

  await authenticateAdmin(request, env);

  const [

    users,

    registrations,

    deposits,

    withdrawals,

    referrals,

    commissions,

    tasks,

    submissions

  ] = await Promise.all([

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.USERS,
      5000
    ),

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
      5000
    ),

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.DEPOSITS,
      5000
    ),

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.WITHDRAWALS,
      5000
    ),

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.REFERRALS,
      5000
    ),

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS,
      5000
    ),

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.TASKS,
      5000
    ),

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
      5000
    )

  ]);

  const activeUsers = users.filter(user =>
    normalizeStatus(user.status) === "active"
  );

  const pendingUsers = users.filter(user =>
    normalizeStatus(user.status) === "pending"
  );

  const suspendedUsers = users.filter(user =>
    ["suspended", "blocked", "banned"].includes(
      normalizeStatus(user.status)
    )
  );

  const approvedDeposits = deposits.filter(item =>
    normalizeStatus(item.status) === "approved"
  );

  const pendingDeposits = deposits.filter(item =>
    normalizeStatus(item.status) === "pending"
  );

  const approvedWithdrawals = withdrawals.filter(item =>
    normalizeStatus(item.status) === "approved" ||
    normalizeStatus(item.status) === "paid"
  );

  const pendingWithdrawals = withdrawals.filter(item =>
    normalizeStatus(item.status) === "pending"
  );

  const approvedRegistrations = registrations.filter(item =>
    normalizeStatus(item.status) === "approved"
  );

  const pendingRegistrations = registrations.filter(item =>
    normalizeStatus(item.status) === "pending"
  );

  const totalDepositAmount = approvedDeposits.reduce(
    (sum, item) =>
      sum + safeNumber(item.amount),
    0
  );

  const totalWithdrawalAmount = approvedWithdrawals.reduce(
    (sum, item) =>
      sum + safeNumber(item.amount),
    0
  );

  return successResponse({

    overview: {

      totalUsers: users.length,

      activeUsers: activeUsers.length,

      pendingUsers: pendingUsers.length,

      suspendedUsers: suspendedUsers.length,

      totalReferrals: referrals.length,

      totalReferralCommissions: commissions.length,

      totalTasks: tasks.length,

      totalTaskSubmissions: submissions.length,

      totalDeposits: deposits.length,

      pendingDeposits: pendingDeposits.length,

      approvedDeposits: approvedDeposits.length,

      totalDepositAmount,

      totalWithdrawals: withdrawals.length,

      pendingWithdrawals: pendingWithdrawals.length,

      approvedWithdrawals: approvedWithdrawals.length,

      totalWithdrawalAmount,

      totalRegistrationPayments: registrations.length,

      pendingRegistrationPayments:
        pendingRegistrations.length,

      approvedRegistrationPayments:
        approvedRegistrations.length

    },

    recentUsers: sortNewest(users).slice(0, 10),

    recentDeposits: sortNewest(deposits).slice(0, 5),

    recentWithdrawals:
      sortNewest(withdrawals).slice(0, 5),

    recentRegistrations:
      sortNewest(registrations).slice(0, 5)

  });

}


/* =========================================================
   PART 5 — ADMIN USERS
========================================================= */

async function getAdminUsers(request, env) {

  await authenticateAdmin(request, env);

  const users = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.USERS,
    5000
  );

  return successResponse({

    users: sortNewest(users),

    total: users.length

  });

}


/* =========================================================
   PART 5 — ADMIN USER DETAILS
========================================================= */

async function getAdminUserDetails(
  request,
  env,
  uid
) {

  await authenticateAdmin(request, env);

  if (!uid) {

    throw new APIError(
      "User ID is required.",
      400,
      "UID_REQUIRED"
    );

  }

  const profile = await getUserProfile(
    env,
    uid
  );

  if (!profile) {

    throw new APIError(
      "User not found.",
      404,
      "USER_NOT_FOUND"
    );

  }

  const [

    transactions,

    referrals,

    commissions,

    deposits,

    withdrawals

  ] = await Promise.all([

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.TRANSACTIONS,
      5000
    ),

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.REFERRALS,
      5000
    ),

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS,
      5000
    ),

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.DEPOSITS,
      5000
    ),

    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.WITHDRAWALS,
      5000
    )

  ]);

  return successResponse({

    user: profile,

    transactions: transactions.filter(
      item => item.uid === uid
    ),

    referrals: referrals.filter(
      item =>
        item.sponsorUid === uid ||
        item.referredUid === uid
    ),

    commissions: commissions.filter(
      item => item.sponsorUid === uid
    ),

    deposits: deposits.filter(
      item => item.uid === uid
    ),

    withdrawals: withdrawals.filter(
      item => item.uid === uid
    )

  });

}


/* =========================================================
   PART 5 — ADMIN USER STATUS
========================================================= */

async function updateAdminUserStatus(
  request,
  env,
  uid
) {

  await authenticateAdmin(request, env);

  const body = await readJSON(request);

  requireFields(body, ["status"]);

  const nextStatus = normalizeStatus(body.status);

  const allowedStatuses = [

    "active",

    "pending",

    "suspended",

    "blocked"

  ];

  if (!allowedStatuses.includes(nextStatus)) {

    throw new APIError(
      "Invalid account status.",
      400,
      "INVALID_ACCOUNT_STATUS"
    );

  }

  const current = await firestoreGetWithMetadata(

    env,

    CONFIG.COLLECTIONS.USERS,

    uid

  );

  if (!current.data) {

    throw new APIError(
      "User not found.",
      404,
      "USER_NOT_FOUND"
    );

  }

  if (nextStatus === "active") {

    validateAccountActivation(current.data);

  }

  await firestoreUpdateIfUnchanged(

    env,

    CONFIG.COLLECTIONS.USERS,

    uid,

    {

      status: nextStatus,

      accountStatus: nextStatus,

      updatedAt: nowISO()

    },

    current.updateTime

  );

  logInfo("ADMIN_USER_STATUS_UPDATED", {
    uid,
    status: nextStatus
  });

  return successResponse({

    message: "User status updated.",

    uid,

    status: nextStatus

  });

}


/* =========================================================
   PART 5 — REGISTRATION PAYMENTS LIST
========================================================= */

async function getAdminRegistrationPayments(
  request,
  env
) {

  const payments = await adminGetCollection(

    request,

    env,

    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS

  );

  return successResponse({

    payments: sortNewest(payments),

    total: payments.length

  });

}


/* =========================================================
   PART 5 — APPROVE REGISTRATION PAYMENT
========================================================= */

async function approveRegistrationPayment(
  request,
  env,
  paymentId
) {

  await authenticateAdmin(request, env);

  const paymentCurrent =
    await firestoreGetWithMetadata(

      env,

      CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,

      paymentId

    );

  const payment = paymentCurrent.data;

  if (!payment) {

    throw new APIError(
      "Registration payment not found.",
      404,
      "PAYMENT_NOT_FOUND"
    );

  }

  if (normalizeStatus(payment.status) !== "pending") {

    throw new APIError(
      "This registration payment has already been reviewed.",
      409,
      "PAYMENT_ALREADY_REVIEWED"
    );

  }

  if (
    safeNumber(payment.amount) !==
    CONFIG.REGISTRATION_FEE
  ) {

    throw new APIError(
      "Registration payment amount is incorrect.",
      409,
      "INCORRECT_REGISTRATION_AMOUNT"
    );

  }

  const userCurrent =
    await firestoreGetWithMetadata(

      env,

      CONFIG.COLLECTIONS.USERS,

      payment.uid

    );

  const profile = userCurrent.data;

  if (!profile) {

    throw new APIError(
      "Associated user account not found.",
      404,
      "USER_NOT_FOUND"
    );

  }

  if (
    normalizeStatus(profile.paymentStatus) === "approved"
  ) {

    throw new APIError(
      "Registration payment has already been approved.",
      409,
      "PAYMENT_ALREADY_APPROVED"
    );

  }

  const timestamp = nowISO();

  const writes = [

    {

      update: {

        name: firestoreRelativePath(
          CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
          paymentId
        ),

        fields: encodeFirestoreFields({

          status: "approved",

          reviewedAt: timestamp,

          updatedAt: timestamp

        })

      },

      updateMask: [

        { fieldPath: "status" },

        { fieldPath: "reviewedAt" },

        { fieldPath: "updatedAt" }

      ],

      currentDocument: {

        updateTime: paymentCurrent.updateTime

      }

    },

    {

      update: {

        name: firestoreRelativePath(
          CONFIG.COLLECTIONS.USERS,
          payment.uid
        ),

        fields: encodeFirestoreFields({

          paymentStatus: "approved",

          registrationStatus: "approved",

          status: "active",

          accountStatus: "active",

          registrationPaymentId: paymentId,

          activatedAt: timestamp,

          updatedAt: timestamp

        })

      },

      updateMask: [

        { fieldPath: "paymentStatus" },

        { fieldPath: "registrationStatus" },

        { fieldPath: "status" },

        { fieldPath: "accountStatus" },

        { fieldPath: "registrationPaymentId" },

        { fieldPath: "activatedAt" },

        { fieldPath: "updatedAt" }

      ],

      currentDocument: {

        updateTime: userCurrent.updateTime

      }

    }

  ];

  await firestoreCommit(env, writes);

  logInfo("REGISTRATION_PAYMENT_APPROVED", {
    paymentId,
    uid: payment.uid
  });

  return successResponse({

    message: "Registration payment approved. Account activated.",

    paymentId,

    uid: payment.uid,

    status: "approved"

  });

}


/* =========================================================
   PART 5 — REJECT REGISTRATION PAYMENT
========================================================= */

async function rejectRegistrationPayment(
  request,
  env,
  paymentId
) {

  await authenticateAdmin(request, env);

  const body = await readJSON(request);

  const reason = sanitizeText(
    body.reason || "Payment rejected by administrator.",
    300
  );

  const current =
    await firestoreGetWithMetadata(

      env,

      CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,

      paymentId

    );

  const payment = current.data;

  if (!payment) {

    throw new APIError(
      "Registration payment not found.",
      404,
      "PAYMENT_NOT_FOUND"
    );

  }

  if (normalizeStatus(payment.status) !== "pending") {

    throw new APIError(
      "Payment has already been reviewed.",
      409,
      "PAYMENT_ALREADY_REVIEWED"
    );

  }

  const timestamp = nowISO();

  const writes = [

    {

      update: {

        name: firestoreRelativePath(
          CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
          paymentId
        ),

        fields: encodeFirestoreFields({

          status: "rejected",

          rejectionReason: reason,

          reviewedAt: timestamp,

          updatedAt: timestamp

        })

      },

      updateMask: [

        { fieldPath: "status" },

        { fieldPath: "rejectionReason" },

        { fieldPath: "reviewedAt" },

        { fieldPath: "updatedAt" }

      ],

      currentDocument: {

        updateTime: current.updateTime

      }

    }

  ];

  await firestoreCommit(env, writes);

  return successResponse({

    message: "Registration payment rejected.",

    paymentId,

    reason

  });

}


/* =========================================================
   PART 5 — DEPOSITS LIST
========================================================= */

async function getAdminDeposits(request, env) {

  const deposits = await adminGetCollection(

    request,

    env,

    CONFIG.COLLECTIONS.DEPOSITS

  );

  return successResponse({

    deposits: sortNewest(deposits),

    total: deposits.length

  });

}


/* =========================================================
   PART 5 — APPROVE DEPOSIT
========================================================= */

async function approveDeposit(
  request,
  env,
  depositId
) {

  await authenticateAdmin(request, env);

  const depositCurrent =
    await firestoreGetWithMetadata(

      env,

      CONFIG.COLLECTIONS.DEPOSITS,

      depositId

    );

  const deposit = depositCurrent.data;

  if (!deposit) {

    throw new APIError(
      "Deposit not found.",
      404,
      "DEPOSIT_NOT_FOUND"
    );

  }

  if (normalizeStatus(deposit.status) !== "pending") {

    throw new APIError(
      "Deposit has already been reviewed.",
      409,
      "DEPOSIT_ALREADY_REVIEWED"
    );

  }

  const userCurrent =
    await firestoreGetWithMetadata(

      env,

      CONFIG.COLLECTIONS.USERS,

      deposit.uid

    );

  if (!userCurrent.data) {

    throw new APIError(
      "Associated user not found.",
      404,
      "USER_NOT_FOUND"
    );

  }

  const amount = validateAmount(deposit.amount);

  const newBalance = validateBalanceMutation(

    getUserBalance(userCurrent.data),

    amount

  );

  const timestamp = nowISO();

  const transactionId = createID("TX");

  await firestoreCommit(

    env,

    [

      {

        update: {

          name: firestoreRelativePath(
            CONFIG.COLLECTIONS.DEPOSITS,
            depositId
          ),

          fields: encodeFirestoreFields({

            status: "approved",

            reviewedAt: timestamp,

            updatedAt: timestamp

          })

        },

        updateMask: [

          { fieldPath: "status" },

          { fieldPath: "reviewedAt" },

          { fieldPath: "updatedAt" }

        ],

        currentDocument: {

          updateTime: depositCurrent.updateTime

        }

      },

      {

        update: {

          name: firestoreRelativePath(
            CONFIG.COLLECTIONS.USERS,
            deposit.uid
          ),

          fields: encodeFirestoreFields({

            cashBalance: newBalance,

            updatedAt: timestamp

          })

        },

        updateMask: [

          { fieldPath: "cashBalance" },

          { fieldPath: "updatedAt" }

        ],

        currentDocument: {

          updateTime: userCurrent.updateTime

        }

      },

      {

        update: {

          name: firestoreRelativePath(
            CONFIG.COLLECTIONS.TRANSACTIONS,
            transactionId
          ),

          fields: encodeFirestoreFields({

            uid: deposit.uid,

            type: "deposit",

            amount,

            currency: CONFIG.CURRENCY,

            status: "completed",

            relatedId: depositId,

            description: "Approved deposit",

            createdAt: timestamp

          })

        },

        currentDocument: {

          exists: false

        }

      }

    ]

  );

  return successResponse({

    message: "Deposit approved and wallet credited.",

    depositId,

    amount,

    newBalance

  });

}


/* =========================================================
   PART 5 — REJECT DEPOSIT
========================================================= */

async function rejectDeposit(
  request,
  env,
  depositId
) {

  await authenticateAdmin(request, env);

  const body = await readJSON(request);

  const reason = sanitizeText(
    body.reason || "Deposit rejected.",
    300
  );

  const current =
    await firestoreGetWithMetadata(

      env,

      CONFIG.COLLECTIONS.DEPOSITS,

      depositId

    );

  if (!current.data) {

    throw new APIError(
      "Deposit not found.",
      404,
      "DEPOSIT_NOT_FOUND"
    );

  }

  if (normalizeStatus(current.data.status) !== "pending") {

    throw new APIError(
      "Deposit has already been reviewed.",
      409,
      "DEPOSIT_ALREADY_REVIEWED"
    );

  }

  await firestoreUpdateIfUnchanged(

    env,

    CONFIG.COLLECTIONS.DEPOSITS,

    depositId,

    {

      status: "rejected",

      rejectionReason: reason,

      reviewedAt: nowISO(),

      updatedAt: nowISO()

    },

    current.updateTime

  );

  return successResponse({

    message: "Deposit rejected.",

    depositId,

    reason

  });

}


/* =========================================================
   PART 5 — WITHDRAWALS LIST
========================================================= */

async function getAdminWithdrawals(
  request,
  env
) {

  const withdrawals = await adminGetCollection(

    request,

    env,

    CONFIG.COLLECTIONS.WITHDRAWALS

  );

  return successResponse({

    withdrawals: sortNewest(withdrawals),

    total: withdrawals.length

  });

}


/* =========================================================
   PART 5 — APPROVE WITHDRAWAL
========================================================= */

async function approveWithdrawal(
  request,
  env,
  withdrawalId
) {

  await authenticateAdmin(request, env);

  const current =
    await firestoreGetWithMetadata(

      env,

      CONFIG.COLLECTIONS.WITHDRAWALS,

      withdrawalId

    );

  const withdrawal = current.data;

  if (!withdrawal) {

    throw new APIError(
      "Withdrawal not found.",
      404,
      "WITHDRAWAL_NOT_FOUND"
    );

  }

  if (normalizeStatus(withdrawal.status) !== "pending") {

    throw new APIError(
      "Withdrawal has already been reviewed.",
      409,
      "WITHDRAWAL_ALREADY_REVIEWED"
    );

  }

  await firestoreUpdateIfUnchanged(

    env,

    CONFIG.COLLECTIONS.WITHDRAWALS,

    withdrawalId,

    {

      status: "approved",

      reviewedAt: nowISO(),

      updatedAt: nowISO()

    },

    current.updateTime

  );

  return successResponse({

    message: "Withdrawal approved for manual payment.",

    withdrawalId,

    status: "approved",

    automaticTransfer: false

  });

}


/* =========================================================
   PART 5 — REJECT WITHDRAWAL
========================================================= */

async function rejectWithdrawal(
  request,
  env,
  withdrawalId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  const reason = String(body.reason || "Rejected by administrator")
    .trim()
    .slice(0, 500);

  if (!withdrawalId) {
    throw new APIError(400, "Withdrawal ID is required.");
  }

  const withdrawalResult = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId
  );

  if (!withdrawalResult) {
    throw new APIError(404, "Withdrawal not found.");
  }

  const withdrawal = withdrawalResult.data;

  if (!["pending", "approved"].includes(withdrawal.status)) {
    throw new APIError(
      409,
      "This withdrawal cannot be rejected in its current status."
    );
  }

  const userResult = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    withdrawal.uid
  );

  if (!userResult) {
    throw new APIError(404, "Withdrawal owner not found.");
  }

  const amount = Number(withdrawal.amount || 0);

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new APIError(400, "Invalid withdrawal amount.");
  }

  const user = userResult.data;
  const newBalance = Number(user.cashBalance || 0) + amount;

  const writes = [
    {
      update: {
        name: firestoreDocumentName(
          env,
          CONFIG.COLLECTIONS.WITHDRAWALS,
          withdrawalId
        ),
        fields: encodeFirestoreFields({
          ...withdrawal,
          status: "rejected",
          rejectionReason: reason,
          rejectedBy: admin.uid,
          rejectedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        })
      },
      currentDocument: {
        updateTime: withdrawalResult.updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          env,
          CONFIG.COLLECTIONS.USERS,
          withdrawal.uid
        ),
        fields: encodeFirestoreFields({
          ...user,
          cashBalance: newBalance,
          updatedAt: new Date().toISOString()
        })
      },
      currentDocument: {
        updateTime: userResult.updateTime
      }
    }
  ];

  await firestoreCommit(env, writes);

  await createTransaction(env, {
    uid: withdrawal.uid,
    type: "withdrawal_refund",
    amount,
    currency: "FC",
    status: "completed",
    description: "Withdrawal rejection refund",
    referenceId: withdrawalId,
    createdAt: new Date().toISOString()
  });

  return successResponse({
    message: "Withdrawal rejected and balance refunded.",
    withdrawalId,
    refundedAmount: amount,
    newBalance
  });
}


/* =========================================================
   ADMIN — REFERRALS
========================================================= */

async function getAdminReferrals(request, env) {
  await authenticateAdmin(request, env);

  const referrals = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.REFERRALS
  );

  return successResponse({
    referrals: sortNewest(referrals),
    total: referrals.length
  });
}


/* =========================================================
   ADMIN — REFERRAL COMMISSIONS
========================================================= */

async function getAdminReferralCommissions(request, env) {
  await authenticateAdmin(request, env);

  const commissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS
  );

  const totalAmount = commissions.reduce(
    (total, item) => total + Number(item.amount || 0),
    0
  );

  return successResponse({
    commissions: sortNewest(commissions),
    total: commissions.length,
    totalAmount
  });
}


/* =========================================================
   ADMIN — TASKS
========================================================= */

async function getAdminTasks(request, env) {
  await authenticateAdmin(request, env);

  const tasks = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASKS
  );

  return successResponse({
    tasks: sortNewest(tasks),
    total: tasks.length
  });
}


async function createAdminTask(request, env) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  const title = String(body.title || "").trim();
  const description = String(body.description || "").trim();
  const category = String(body.category || "daily").trim();

  if (!title || !description) {
    throw new APIError(
      400,
      "Task title and description are required."
    );
  }

  const taskId = crypto.randomUUID();
  const now = new Date().toISOString();

  const task = {
    title: title.slice(0, 150),
    description: description.slice(0, 2000),
    category,
    rewardPoints: CONFIG.TASK_REWARD_POINTS,
    status: "active",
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

  return successResponse({
    message: "Task created successfully.",
    taskId,
    task
  }, 201);
}


async function updateAdminTaskStatus(
  request,
  env,
  taskId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  const status = String(body.status || "").toLowerCase();

  if (!["active", "inactive", "suspended"].includes(status)) {
    throw new APIError(400, "Invalid task status.");
  }

  const result = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASKS,
    taskId
  );

  if (!result) {
    throw new APIError(404, "Task not found.");
  }

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.TASKS,
    taskId,
    {
      status,
      updatedAt: new Date().toISOString(),
      updatedBy: admin.uid
    },
    result.updateTime
  );

  return successResponse({
    message: "Task status updated.",
    taskId,
    status
  });
}


/* =========================================================
   PART 5 COMPLETE
   PART 6: TASK SUBMISSIONS, NOTIFICATIONS,
   ACTIVITY LOGS, API ROUTER AND WORKER EXPORT
========================================================= *//* =========================================================
   PART 6 — TASK SUBMISSIONS
========================================================= */

/* ---------------------------------------------------------
   MEMBER — GET AVAILABLE TASKS
--------------------------------------------------------- */

async function getMemberTasks(request, env) {
  await authenticateMember(request, env);

  const tasks = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASKS
  );

  const activeTasks = tasks.filter(
    task => task.status === "active"
  );

  return successResponse({
    tasks: sortNewest(activeTasks),
    total: activeTasks.length,
    rewardPerTask: CONFIG.TASK_REWARD_POINTS,
    dailyLimit: CONFIG.DAILY_TASK_LIMIT
  });
}


/* ---------------------------------------------------------
   MEMBER — GET OWN TASK SUBMISSIONS
--------------------------------------------------------- */

async function getMemberTaskSubmissions(request, env) {
  const member = await authenticateMember(request, env);

  const submissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS
  );

  const ownSubmissions = submissions.filter(
    item => item.uid === member.uid
  );

  return successResponse({
    submissions: sortNewest(ownSubmissions),
    total: ownSubmissions.length
  });
}


/* ---------------------------------------------------------
   MEMBER — SUBMIT TASK
--------------------------------------------------------- */

async function submitMemberTask(request, env) {
  const member = await authenticateMember(request, env);
  const body = await readJSON(request);

  const taskId = String(body.taskId || "").trim();
  const proof = String(body.proof || "").trim();

  if (!taskId) {
    throw new APIError(400, "Task ID is required.");
  }

  if (!proof) {
    throw new APIError(400, "Task proof is required.");
  }

  if (proof.length > 3000) {
    throw new APIError(400, "Task proof is too long.");
  }

  const taskResult = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASKS,
    taskId
  );

  if (!taskResult || taskResult.data.status !== "active") {
    throw new APIError(404, "Active task not found.");
  }

  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  const allSubmissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS
  );

  const todaysSubmissions = allSubmissions.filter(item => {
    if (item.uid !== member.uid) return false;

    const createdAt = String(item.createdAt || "");

    return createdAt.slice(0, 10) === today;
  });

  if (todaysSubmissions.length >= CONFIG.DAILY_TASK_LIMIT) {
    throw new APIError(
      429,
      "You have reached your daily task submission limit."
    );
  }

  const alreadySubmitted = todaysSubmissions.some(
    item => item.taskId === taskId
  );

  if (alreadySubmitted) {
    throw new APIError(
      409,
      "You have already submitted this task today."
    );
  }

  const submissionId = crypto.randomUUID();

  const submission = {
    uid: member.uid,
    taskId,
    taskTitle: taskResult.data.title || "",
    proof,
    rewardPoints: CONFIG.TASK_REWARD_POINTS,
    status: "pending",
    createdAt: now.toISOString(),
    updatedAt: now.toISOString()
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    submissionId,
    submission
  );

  return successResponse({
    message: "Task submitted successfully. Awaiting administrator review.",
    submissionId,
    status: "pending",
    rewardPoints: CONFIG.TASK_REWARD_POINTS
  }, 201);
}


/* =========================================================
   ADMIN — TASK SUBMISSIONS
========================================================= */

async function getAdminTaskSubmissions(request, env) {
  await authenticateAdmin(request, env);

  const submissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS
  );

  return successResponse({
    submissions: sortNewest(submissions),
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


/* ---------------------------------------------------------
   ADMIN — APPROVE TASK SUBMISSION
--------------------------------------------------------- */

async function approveTaskSubmission(
  request,
  env,
  submissionId
) {
  const admin = await authenticateAdmin(request, env);

  const submissionResult = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    submissionId
  );

  if (!submissionResult) {
    throw new APIError(404, "Task submission not found.");
  }

  const submission = submissionResult.data;

  if (submission.status !== "pending") {
    throw new APIError(
      409,
      "This submission has already been reviewed."
    );
  }

  const userResult = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    submission.uid
  );

  if (!userResult) {
    throw new APIError(404, "Member account not found.");
  }

  const user = userResult.data;

  if (
    ["suspended", "blocked", "banned"].includes(
      String(user.status || "").toLowerCase()
    )
  ) {
    throw new APIError(
      403,
      "This member account cannot receive task rewards."
    );
  }

  const reward = CONFIG.TASK_REWARD_POINTS;

  const currentPoints = Number(
    user.entertainmentPoints ??
    user.pointsBalance ??
    0
  );

  if (!Number.isFinite(currentPoints) || currentPoints < 0) {
    throw new APIError(500, "Invalid member points balance.");
  }

  const newPoints = currentPoints + reward;
  const now = new Date().toISOString();
  const transactionId = crypto.randomUUID();

  const updatedUser = {
    ...user,
    entertainmentPoints: newPoints,
    updatedAt: now
  };

  const updatedSubmission = {
    ...submission,
    status: "approved",
    rewardPoints: reward,
    reviewedBy: admin.uid,
    reviewedAt: now,
    updatedAt: now
  };

  const transaction = {
    uid: submission.uid,
    type: "task_reward",
    amount: reward,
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
          env,
          CONFIG.COLLECTIONS.USERS,
          submission.uid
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
          env,
          CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
          submissionId
        ),
        fields: encodeFirestoreFields(updatedSubmission)
      },
      currentDocument: {
        updateTime: submissionResult.updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          env,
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
    message: "Task approved and points credited.",
    submissionId,
    rewardPoints: reward,
    newPointsBalance: newPoints
  });
}


/* ---------------------------------------------------------
   ADMIN — REJECT TASK SUBMISSION
--------------------------------------------------------- */

async function rejectTaskSubmission(
  request,
  env,
  submissionId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  const reason = String(
    body.reason || "Task submission rejected."
  ).trim().slice(0, 500);

  const result = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    submissionId
  );

  if (!result) {
    throw new APIError(404, "Task submission not found.");
  }

  if (result.data.status !== "pending") {
    throw new APIError(
      409,
      "This submission has already been reviewed."
    );
  }

  const updatedSubmission = {
    ...result.data,
    status: "rejected",
    rejectionReason: reason,
    reviewedBy: admin.uid,
    reviewedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    submissionId,
    updatedSubmission,
    result.updateTime
  );

  return successResponse({
    message: "Task submission rejected.",
    submissionId,
    reason
  });
}


/* =========================================================
   ADMIN — NOTIFICATIONS
========================================================= */

async function getAdminNotifications(request, env) {
  await authenticateAdmin(request, env);

  const notifications = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS
  );

  return successResponse({
    notifications: sortNewest(notifications),
    total: notifications.length
  });
}


/* ---------------------------------------------------------
   ADMIN — CREATE NOTIFICATION
--------------------------------------------------------- */

async function createAdminNotification(request, env) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  const title = String(body.title || "").trim();
  const message = String(body.message || "").trim();

  const targetUid = body.uid
    ? String(body.uid).trim()
    : null;

  if (!title || !message) {
    throw new APIError(
      400,
      "Notification title and message are required."
    );
  }

  if (title.length > 150 || message.length > 3000) {
    throw new APIError(
      400,
      "Notification content exceeds the allowed length."
    );
  }

  if (targetUid) {
    const targetUser = await firestoreGet(
      env,
      CONFIG.COLLECTIONS.USERS,
      targetUid
    );

    if (!targetUser) {
      throw new APIError(404, "Target member not found.");
    }
  }

  const notificationId = crypto.randomUUID();
  const now = new Date().toISOString();

  const notification = {
    title,
    message,
    audience: targetUid ? "member" : "all",
    uid: targetUid,
    createdBy: admin.uid,
    createdAt: now,
    updatedAt: now,
    status: "published"
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId,
    notification
  );

  return successResponse({
    message: "Notification published successfully.",
    notificationId,
    notification
  }, 201);
}


/* =========================================================
   ADMIN — ACTIVITY LOGS
========================================================= */

async function getAdminActivityLogs(request, env) {
  await authenticateAdmin(request, env);

  const logs = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.ADMIN_LOGS
  );

  return successResponse({
    logs: sortNewest(logs),
    total: logs.length
  });
}


/* ---------------------------------------------------------
   INTERNAL — CREATE ADMIN LOG
--------------------------------------------------------- */

async function createAdminLog(env, data) {
  try {
    const logId = crypto.randomUUID();
    const now = new Date().toISOString();

    const log = {
      action: String(data.action || "unknown"),
      adminUid: data.adminUid || null,
      targetUid: data.targetUid || null,
      targetId: data.targetId || null,
      details: data.details || {},
      createdAt: now
    };

    await firestoreSafeCreate(
      env,
      CONFIG.COLLECTIONS.ADMIN_LOGS,
      logId,
      log
    );

    return true;
  } catch (error) {
    console.error("Admin log creation failed:", error.message);
    return false;
  }
}


/* =========================================================
   MEMBER — NOTIFICATIONS
========================================================= */

async function getMemberNotifications(request, env) {
  const member = await authenticateMember(request, env);

  const notifications = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS
  );

  const visibleNotifications = notifications.filter(item => {
    if (item.status !== "published") return false;

    return (
      item.audience === "all" ||
      item.uid === member.uid
    );
  });

  return successResponse({
    notifications: sortNewest(visibleNotifications),
    total: visibleNotifications.length
  });
}


/* =========================================================
   API ROUTER — RESPONSE HELPERS
========================================================= */

function addCORSHeaders(request, response) {
  const headers = new Headers(response.headers);

  const origin = request.headers.get("Origin");

  if (
    !origin ||
    origin === CONFIG.ALLOWED_ORIGIN
  ) {
    headers.set(
      "Access-Control-Allow-Origin",
      CONFIG.ALLOWED_ORIGIN
    );
  }

  headers.set(
    "Access-Control-Allow-Methods",
    "GET, POST, PATCH, PUT, DELETE, OPTIONS"
  );

  headers.set(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization"
  );

  headers.set("Access-Control-Max-Age", "86400");
  headers.set("Vary", "Origin");

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}


function workerJSON(data, status = 200) {
  return new Response(
    JSON.stringify(data),
    {
      status,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      }
    }
  );
}


function getRouteId(path, pattern) {
  const match = path.match(pattern);
  return match ? decodeURIComponent(match[1]) : null;
}


/* =========================================================
   API ROUTER — MAIN HANDLER
========================================================= */

async function handleAPI(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();

  if (method === "OPTIONS") {
    return handleOptions(request);
  }

  if (path === "/" || path === "/health" || path === "/api/health") {
    if (method !== "GET") {
      throw new APIError(405, "Method not allowed.");
    }

    return workerJSON({
      success: true,
      service: CONFIG.SERVICE,
      version: CONFIG.VERSION,
      status: "online",
      verificationRequired: false,
      features: [
        "firebase-authentication",
        "no-email-verification",
        "no-phone-verification",
        "member-registration",
        "member-dashboard",
        "registration-payment",
        "manual-payment-approval",
        "deposits",
        "withdrawals",
        "referrals",
        "referral-commissions",
        "task-management",
        "task-submissions",
        "entertainment-points",
        "member-notifications",
        "admin-notifications",
        "admin-activity-logs"
      ]
    });
  }


  /* =====================================================
     MEMBER ROUTES
  ===================================================== */

  if (path === "/api/member/register" && method === "POST") {
    return registerMember(request, env);
  }

  if (path === "/api/member/profile" && method === "GET") {
    return getMemberProfile(request, env);
  }

  if (path === "/api/member/profile" && method === "PATCH") {
    return updateMemberProfile(request, env);
  }

  if (path === "/api/member/dashboard" && method === "GET") {
    return getMemberDashboard(request, env);
  }

  if (
    path === "/api/member/registration-payment" &&
    method === "POST"
  ) {
    return submitRegistrationPayment(request, env);
  }

  if (path === "/api/member/referrals" && method === "GET") {
    return getMemberReferrals(request, env);
  }

  if (path === "/api/member/deposits" && method === "POST") {
    return createMemberDeposit(request, env);
  }

  if (path === "/api/member/withdrawals" && method === "POST") {
    return createMemberWithdrawal(request, env);
  }

  if (path === "/api/member/transactions" && method === "GET") {
    return getMemberTransactions(request, env);
  }

  if (
    path === "/api/member/notifications" &&
    method === "GET"
  ) {
    return getMemberNotifications(request, env);
  }

  if (path === "/api/member/tasks" && method === "GET") {
    return getMemberTasks(request, env);
  }

  if (
    path === "/api/member/task-submissions" &&
    method === "GET"
  ) {
    return getMemberTaskSubmissions(request, env);
  }

  if (
    path === "/api/member/task-submissions" &&
    method === "POST"
  ) {
    return submitMemberTask(request, env);
  }


  /* =====================================================
     ADMIN ROUTES — OVERVIEW
  ===================================================== */

  if (path === "/api/admin/overview" && method === "GET") {
    return getAdminOverview(request, env);
  }


  /* =====================================================
     ADMIN ROUTES — USERS
  ===================================================== */

  if (path === "/api/admin/users" && method === "GET") {
    return getAdminUsers(request, env);
  }

  const userDetailsId = getRouteId(
    path,
    /^\/api\/admin\/users\/([^/]+)(?:\/details)?$/
  );

  if (
    userDetailsId &&
    method === "GET"
  ) {
    return getAdminUserDetails(
      request,
      env,
      userDetailsId
    );
  }

  const userStatusId = getRouteId(
    path,
    /^\/api\/admin\/users\/([^/]+)\/status$/
  );

  if (userStatusId && method === "PATCH") {
    return updateAdminUserStatus(
      request,
      env,
      userStatusId
    );
  }


  /* =====================================================
     ADMIN ROUTES — REGISTRATION PAYMENTS
  ===================================================== */

  if (
    path === "/api/admin/registration-payments" &&
    method === "GET"
  ) {
    return getAdminRegistrationPayments(request, env);
  }

  const registrationApproveId = getRouteId(
    path,
    /^\/api\/admin\/registration-payments\/([^/]+)\/approve$/
  );

  if (registrationApproveId && method === "POST") {
    return approveRegistrationPayment(
      request,
      env,
      registrationApproveId
    );
  }

  const registrationRejectId = getRouteId(
    path,
    /^\/api\/admin\/registration-payments\/([^/]+)\/reject$/
  );

  if (registrationRejectId && method === "POST") {
    return rejectRegistrationPayment(
      request,
      env,
      registrationRejectId
    );
  }


  /* =====================================================
     ADMIN ROUTES — DEPOSITS
  ===================================================== */

  if (path === "/api/admin/deposits" && method === "GET") {
    return getAdminDeposits(request, env);
  }

  const depositApproveId = getRouteId(
    path,
    /^\/api\/admin\/deposits\/([^/]+)\/approve$/
  );

  if (depositApproveId && method === "POST") {
    return approveDeposit(
      request,
      env,
      depositApproveId
    );
  }

  const depositRejectId = getRouteId(
    path,
    /^\/api\/admin\/deposits\/([^/]+)\/reject$/
  );

  if (depositRejectId && method === "POST") {
    return rejectDeposit(
      request,
      env,
      depositRejectId
    );
  }


  /* =====================================================
     ADMIN ROUTES — WITHDRAWALS
  ===================================================== */

  if (
    path === "/api/admin/withdrawals" &&
    method === "GET"
  ) {
    return getAdminWithdrawals(request, env);
  }

  const withdrawalApproveId = getRouteId(
    path,
    /^\/api\/admin\/withdrawals\/([^/]+)\/approve$/
  );

  if (withdrawalApproveId && method === "POST") {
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

    if (withdrawalRejectId && method === "POST") {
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

  if (withdrawalPaidId && method === "POST") {
    return markWithdrawalPaid(
      request,
      env,
      withdrawalPaidId
    );
  }


  /* =====================================================
     ADMIN ROUTES — REFERRALS
  ===================================================== */

  if (
    path === "/api/admin/referrals" &&
    method === "GET"
  ) {
    return getAdminReferrals(request, env);
  }

  if (
    path === "/api/admin/referral-commissions" &&
    method === "GET"
  ) {
    return getAdminReferralCommissions(request, env);
  }


  /* =====================================================
     ADMIN ROUTES — TASKS
  ===================================================== */

  if (path === "/api/admin/tasks" && method === "GET") {
    return getAdminTasks(request, env);
  }

  if (path === "/api/admin/tasks" && method === "POST") {
    return createAdminTask(request, env);
  }

  const taskStatusId = getRouteId(
    path,
    /^\/api\/admin\/tasks\/([^/]+)\/status$/
  );

  if (taskStatusId && method === "PATCH") {
    return updateAdminTaskStatus(
      request,
      env,
      taskStatusId
    );
  }


  /* =====================================================
     ADMIN ROUTES — TASK SUBMISSIONS
  ===================================================== */

  if (
    path === "/api/admin/task-submissions" &&
    method === "GET"
  ) {
    return getAdminTaskSubmissions(request, env);
  }

  const submissionApproveId = getRouteId(
    path,
    /^\/api\/admin\/task-submissions\/([^/]+)\/approve$/
  );

  if (submissionApproveId && method === "POST") {
    return approveTaskSubmission(
      request,
      env,
      submissionApproveId
    );
  }

  const submissionRejectId = getRouteId(
    path,
    /^\/api\/admin\/task-submissions\/([^/]+)\/reject$/
  );

  if (submissionRejectId && method === "POST") {
    return rejectTaskSubmission(
      request,
      env,
      submissionRejectId
    );
  }


  /* =====================================================
     ADMIN ROUTES — NOTIFICATIONS
  ===================================================== */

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


  /* =====================================================
     ADMIN ROUTES — ACTIVITY LOGS
  ===================================================== */

  if (
    path === "/api/admin/logs" &&
    method === "GET"
  ) {
    return getAdminActivityLogs(request, env);
  }


  throw new APIError(404, "API endpoint not found.");
}


/* =========================================================
   FINAL WORKER EXPORT
========================================================= */

export default {
  async fetch(request, env, ctx) {
    try {
      const response = await handleAPI(request, env);

      return addCORSHeaders(request, response);

    } catch (error) {
      console.error(
        "GAEL TECH API ERROR:",
        error && error.message
          ? error.message
          : String(error)
      );

      const status =
        error instanceof APIError
          ? error.status
          : 500;

      const message =
        error instanceof APIError
          ? error.message
          : "Internal server error.";

      const response = workerJSON({
        success: false,
        error: message
      }, status);

      return addCORSHeaders(request, response);
    }
  }
};

/* =========================================================
   GAEL TECH API — VERSION 16.0
   END OF WORKER
========================================================= */
