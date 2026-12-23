<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>GAEL TECH Worker Code</title>
<style>
body{margin:0;background:#111827;color:#e5e7eb;font:15px/1.5 system-ui,sans-serif}
header{padding:18px 20px;background:#1f2937;position:sticky;top:0}
h1{font-size:20px;margin:0 0 6px}
p{margin:0;color:#cbd5e1}
pre{margin:0;padding:20px;white-space:pre;overflow:auto;font:13px/1.5 ui-monospace,monospace}
code{color:#d1fae5}
</style>
</head>
<body>
<header><h1>GAEL TECH — Worker source</h1>
<p>View-only HTML copy of the updated Cloudflare Worker JavaScript. Deploy the original .js file in Cloudflare Workers.</p></header>
<pre><code>/* =========================================================
   GAEL TECH API — VERSION 18.1
   PART 1/9 — CONFIGURATION &amp; CORE FUNCTIONS
========================================================= */

const CONFIG = Object.freeze({

  SERVICE: &quot;GAEL TECH API&quot;,
  VERSION: &quot;18.1&quot;,

  ADMIN_EMAIL: &quot;gaelmpango080@gmail.com&quot;,

  FIREBASE_PROJECT_ID: &quot;gael-tech&quot;,

   FIREBASE_WEB_API_KEY:
  &quot;AIzaSyCgNAYXZJ0tlQtpvEQpvoY6t-UytmFP-mI&quot;,

  FIREBASE_AUTH_DOMAIN:
    &quot;gael-tech.firebaseapp.com&quot;,

  FIREBASE_DATABASE_URL:
    &quot;https://gael-tech-default-rtdb.europe-west1.firebasedatabase.app&quot;,

  ALLOWED_ORIGIN:
    &quot;https://gaelpro1.github.io&quot;,

  REGISTRATION_FEE: 5000,

  MINIMUM_WITHDRAWAL: 10000,
  // Backward-compatible key used by withdrawal validation and system summary.
  MIN_WITHDRAWAL: 10000,

  TASK_REWARD_POINTS: 50,

  DAILY_TASK_LIMIT: 3,

  REFERRAL_COMMISSIONS: Object.freeze({
    1: 1500,
    2: 750,
    3: 300
  }),

  CURRENCY: &quot;FC&quot;,

  POINTS_CURRENCY: &quot;POINTS&quot;,

  COLLECTIONS: Object.freeze({

    USERS: &quot;users&quot;,

    REFERRAL_CODES: &quot;referralCodes&quot;,

    REFERRALS: &quot;referrals&quot;,

    REFERRAL_COMMISSIONS: &quot;referralCommissions&quot;,

    REGISTRATION_PAYMENTS: &quot;registrationPayments&quot;,

    DEPOSITS: &quot;deposits&quot;,

    WITHDRAWALS: &quot;withdrawals&quot;,

    TRANSACTIONS: &quot;transactions&quot;,

    TASKS: &quot;tasks&quot;,

    TASK_SUBMISSIONS: &quot;taskSubmissions&quot;,

    NOTIFICATIONS: &quot;notifications&quot;,

    ADMIN_LOGS: &quot;adminLogs&quot;

  }),

  PAYMENT_METHODS: Object.freeze([
    &quot;Airtel Money&quot;,
    &quot;M-Pesa&quot;,
    &quot;Orange Money&quot;,
    &quot;Afrimoney&quot;
  ]),

  ACCOUNT_STATUSES: Object.freeze([
    &quot;pending&quot;,
    &quot;active&quot;,
    &quot;suspended&quot;,
    &quot;blocked&quot;
  ])

});


/* =========================================================
   CUSTOM API ERROR
========================================================= */

class APIError extends Error {

  constructor(statusOrMessage, messageOrStatus, details = null) {

    // Accept both (status, message) and legacy (message, status) calls.
    const legacyMessageFirst = typeof statusOrMessage === &quot;string&quot;;
    const status = legacyMessageFirst ? Number(messageOrStatus) : Number(statusOrMessage);
    const message = legacyMessageFirst ? statusOrMessage : messageOrStatus;

    super(String(message || &quot;Request failed.&quot;));

    this.name = &quot;APIError&quot;;
    this.status = Number.isInteger(status) &amp;&amp; status &gt;= 400 &amp;&amp; status &lt;= 599 ? status : 500;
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

  return String(email || &quot;&quot;)
    .trim()
    .toLowerCase();

}


function normalizePhone(phone) {

  return String(phone || &quot;&quot;)
    .replace(/[^\d+]/g, &quot;&quot;)
    .trim();

}


function safeString(value, maxLength = 500) {

  return String(value ?? &quot;&quot;)
    .trim()
    .slice(0, maxLength);

}


function validAmount(value) {

  const amount = Number(value);

  if (
    !Number.isFinite(amount) ||
    amount &lt;= 0
  ) {
    throw new APIError(
      400,
      &quot;Invalid amount.&quot;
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
      &quot;Method not allowed.&quot;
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
        &quot;Content-Type&quot;:
          &quot;application/json; charset=utf-8&quot;,

        &quot;Cache-Control&quot;:
          &quot;no-store, no-cache, must-revalidate&quot;,

        ...additionalHeaders
      }
    }
  );

}


function successResponse(
  data = {},
  status = 200
) {

  return jsonResponse(
    {
      success: true,
      ...data
    },
    status
  );

}


function errorResponse(
  message,
  status = 500,
  details = null
) {

  const response = {
    success: false,
    error: message
  };

  if (details !== null) {
    response.details = details;
  }

  return jsonResponse(response, status);

}


/* =========================================================
   CORS CONFIGURATION
========================================================= */

function getCORSHeaders(request) {

  const origin = request.headers.get(&quot;Origin&quot;);

  const headers = new Headers();

  if (
    !origin ||
    origin === CONFIG.ALLOWED_ORIGIN
  ) {

    headers.set(
      &quot;Access-Control-Allow-Origin&quot;,
      CONFIG.ALLOWED_ORIGIN
    );

  }

  headers.set(
    &quot;Access-Control-Allow-Methods&quot;,
    &quot;GET, POST, PATCH, PUT, DELETE, OPTIONS&quot;
  );

  headers.set(
    &quot;Access-Control-Allow-Headers&quot;,
    &quot;Content-Type, Authorization&quot;
  );

  headers.set(
    &quot;Access-Control-Max-Age&quot;,
    &quot;86400&quot;
  );

  headers.set(
    &quot;Vary&quot;,
    &quot;Origin&quot;
  );

  return headers;

}


function addCORSHeaders(request, response) {

  const headers = new Headers(response.headers);

  const corsHeaders = getCORSHeaders(request);

  for (const [key, value] of corsHeaders.entries()) {

    headers.set(key, value);

  }

  return new Response(
    response.body,
    {
      status: response.status,
      statusText: response.statusText,
      headers
    }
  );

}


function handleOptions(request) {

  const origin = request.headers.get(&quot;Origin&quot;);

  if (
    origin &amp;&amp;
    origin !== CONFIG.ALLOWED_ORIGIN
  ) {

    return jsonResponse(
      {
        success: false,
        error: &quot;Origin not allowed.&quot;
      },
      403
    );

  }

  return new Response(null, {
    status: 204,
    headers: getCORSHeaders(request)
  });

}


/* =========================================================
   REQUEST BODY PARSER
========================================================= */

async function readJSON(request) {

  let body;

  try {

    body = await request.json();

  } catch {

    throw new APIError(
      400,
      &quot;Invalid JSON request body.&quot;
    );

  }

  if (
    !body ||
    typeof body !== &quot;object&quot; ||
    Array.isArray(body)
  ) {

    throw new APIError(
      400,
      &quot;Request body must be a JSON object.&quot;
    );

  }

  return body;

}


/* =========================================================
   AUTHORIZATION HEADER
========================================================= */

function getBearerToken(request) {

  const authorization =
    request.headers.get(&quot;Authorization&quot;) || &quot;&quot;;

  const match = authorization.match(
    /^Bearer\s+(.+)$/i
  );

  if (!match) {

    throw new APIError(
      401,
      &quot;Authentication token is required.&quot;
    );

  }

  return match[1].trim();

}


/* =========================================================
   FIRESTORE DOCUMENT PATHS
========================================================= */

function firestoreDocumentName(
  collection,
  documentId
) {

  if (!collection || !documentId) {

    throw new APIError(
      400,
      &quot;Invalid Firestore document path.&quot;
    );

  }

  return (
    `projects/${CONFIG.FIREBASE_PROJECT_ID}` +
    `/databases/(default)/documents/` +
    `${collection}/${encodeURIComponent(documentId)}`
  );

}


function firestoreCollectionURL(collection) {

  return (
    `https://firestore.googleapis.com/v1/` +
    `projects/${CONFIG.FIREBASE_PROJECT_ID}` +
    `/databases/(default)/documents/` +
    `${collection}`
  );

}


/* =========================================================
   FIRESTORE VALUE ENCODER
========================================================= */

function encodeFirestoreValue(value) {

  if (value === null || value === undefined) {

    return {
      nullValue: null
    };

  }

  if (typeof value === &quot;boolean&quot;) {

    return {
      booleanValue: value
    };

  }

  if (typeof value === &quot;number&quot;) {

    if (!Number.isFinite(value)) {

      throw new APIError(
        400,
        &quot;Invalid numeric Firestore value.&quot;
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

  if (typeof value === &quot;string&quot;) {

    return {
      stringValue: value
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

  if (typeof value === &quot;object&quot;) {

    return {
      mapValue: {
        fields: encodeFirestoreFields(value)
      }
    };

  }

  throw new APIError(
    400,
    &quot;Unsupported Firestore value.&quot;
  );

}


/* =========================================================
   FIRESTORE FIELD ENCODER
========================================================= */

function encodeFirestoreFields(data) {

  const fields = {};

  for (const [key, value] of Object.entries(data || {})) {

    if (value === undefined) {
      continue;
    }

    fields[key] = encodeFirestoreValue(value);

  }

  return fields;

}


/* =========================================================
   FIRESTORE VALUE DECODER
========================================================= */

function decodeFirestoreValue(value) {

  if (!value) {
    return null;
  }

  if (&quot;nullValue&quot; in value) {
    return null;
  }

  if (&quot;stringValue&quot; in value) {
    return value.stringValue;
  }

  if (&quot;booleanValue&quot; in value) {
    return value.booleanValue;
  }

  if (&quot;integerValue&quot; in value) {
    return Number(value.integerValue);
  }

  if (&quot;doubleValue&quot; in value) {
    return Number(value.doubleValue);
  }

  if (&quot;timestampValue&quot; in value) {
    return value.timestampValue;
  }

  if (&quot;referenceValue&quot; in value) {
    return value.referenceValue;
  }

  if (&quot;arrayValue&quot; in value) {

    return (
      value.arrayValue.values || []
    ).map(decodeFirestoreValue);

  }

  if (&quot;mapValue&quot; in value) {

    return decodeFirestoreFields(
      value.mapValue.fields || {}
    );

  }

  return null;

}


/* =========================================================
   FIRESTORE FIELD DECODER
========================================================= */

function decodeFirestoreFields(fields) {

  const result = {};

  for (const [key, value] of Object.entries(fields || {})) {

    result[key] = decodeFirestoreValue(value);

  }

  return result;

}


/* =========================================================
   FIRESTORE DOCUMENT DECODER
========================================================= */

function decodeFirestoreDocument(document) {

  if (!document) {
    return null;
  }

  const name = document.name || &quot;&quot;;

  const id = name.split(&quot;/&quot;).pop();

  return {
    id,
    ...decodeFirestoreFields(
      document.fields || {}
    )
  };

}


/* =========================================================
   DATE HELPERS
========================================================= */

function getStartOfTodayUTC() {

  const date = new Date();

  date.setUTCHours(0, 0, 0, 0);

  return date.toISOString();

}


function isTodayUTC(value) {

  if (!value) {
    return false;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return false;
  }

  return (
    date.toISOString().slice(0, 10) ===
    nowISO().slice(0, 10)
  );

}

/* =========================================================
   SORTING HELPERS — CORRECTED
========================================================= */

function sortNewest(items) {

  // Ensure the input is an array
  if (!Array.isArray(items)) {
    return [];
  }

  function getTimestamp(item) {

    if (!item || typeof item !== &quot;object&quot;) {
      return 0;
    }

    const value =
      item.createdAt ??
      item.updatedAt ??
      item.timestamp ??
      item.created_at ??
      item.date ??
      null;

    if (value === null || value === undefined) {
      return 0;
    }

    // Firestore Timestamp object
    if (typeof value.toDate === &quot;function&quot;) {
      const time = value.toDate().getTime();
      return Number.isFinite(time) ? time : 0;
    }

    // Firestore REST timestamp
    if (typeof value === &quot;object&quot;) {

      const seconds =
        value.seconds ??
        value._seconds ??
        value.epochSeconds;

      if (seconds !== undefined) {
        const time = Number(seconds) * 1000;
        return Number.isFinite(time) ? time : 0;
      }
    }

    // Numeric timestamp
    if (typeof value === &quot;number&quot;) {
      return Number.isFinite(value) ? value : 0;
    }

    // Date string
    const time = new Date(value).getTime();

    return Number.isFinite(time) ? time : 0;
  }

  return items
    .filter(item =&gt;
      item !== null &amp;&amp;
      typeof item === &quot;object&quot; &amp;&amp;
      !Array.isArray(item)
    )
    .sort((a, b) =&gt; {
      return getTimestamp(b) - getTimestamp(a);
    });
}


/* =========================================================
   PART 1 COMPLETE
   NEXT: PART 2/9 — FIREBASE AUTHENTICATION
   AND SECURE FIRESTORE CONNECTION
========================================================= *//* =========================================================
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
      &quot;FIREBASE_SERVICE_ACCOUNT secret is missing.&quot;
    );
  }

  let account;

  try {

    account = typeof raw === &quot;string&quot;
      ? JSON.parse(raw)
      : raw;

  } catch {

    throw new APIError(
      500,
      &quot;Firebase service account JSON is invalid.&quot;
    );

  }

  if (
    !account.client_email ||
    !account.private_key
  ) {

    throw new APIError(
      500,
      &quot;Firebase service account credentials are incomplete.&quot;
    );

  }

  if (
    account.project_id &amp;&amp;
    account.project_id !== CONFIG.FIREBASE_PROJECT_ID
  ) {

    throw new APIError(
      500,
      &quot;Firebase service account project mismatch.&quot;
    );

  }

  serviceAccountCache = account;

  return account;

}


/* =========================================================
   BASE64URL ENCODING
========================================================= */

function base64UrlEncode(bytes) {

  let binary = &quot;&quot;;

  for (const byte of bytes) {

    binary += String.fromCharCode(byte);

  }

  return btoa(binary)
    .replace(/\+/g, &quot;-&quot;)
    .replace(/\//g, &quot;_&quot;)
    .replace(/=+$/g, &quot;&quot;);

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
    .replace(/-----BEGIN PRIVATE KEY-----/g, &quot;&quot;)
    .replace(/-----END PRIVATE KEY-----/g, &quot;&quot;)
    .replace(/\s/g, &quot;&quot;);

  const binary = atob(pem);

  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i &lt; binary.length; i++) {

    bytes[i] = binary.charCodeAt(i);

  }

  return crypto.subtle.importKey(
    &quot;pkcs8&quot;,
    bytes.buffer,
    {
      name: &quot;RSASSA-PKCS1-v1_5&quot;,
      hash: &quot;SHA-256&quot;
    },
    false,
    [&quot;sign&quot;]
  );

}


/* =========================================================
   CREATE GOOGLE SERVICE ACCOUNT JWT
========================================================= */

async function createGoogleJWT(env) {

  const account = getServiceAccount(env);

  const now = Math.floor(Date.now() / 1000);

  const header = {
    alg: &quot;RS256&quot;,
    typ: &quot;JWT&quot;
  };

  const payload = {
    iss: account.client_email,

    scope:
      &quot;https://www.googleapis.com/auth/datastore&quot;,

    aud:
      &quot;https://oauth2.googleapis.com/token&quot;,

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
    &quot;RSASSA-PKCS1-v1_5&quot;,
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
    googleAccessTokenCache.token &amp;&amp;
    googleAccessTokenCache.expiresAt &gt; now + 60000
  ) {

    return googleAccessTokenCache.token;

  }

  const assertion = await createGoogleJWT(env);

  const response = await fetch(
    &quot;https://oauth2.googleapis.com/token&quot;,
    {
      method: &quot;POST&quot;,

      headers: {
        &quot;Content-Type&quot;:
          &quot;application/x-www-form-urlencoded&quot;
      },

      body: new URLSearchParams({
        grant_type:
          &quot;urn:ietf:params:oauth:grant-type:jwt-bearer&quot;,

        assertion
      })
    }
  );

  const data = await response.json();

  if (!response.ok || !data.access_token) {

    console.error(
      &quot;Google OAuth error:&quot;,
      data.error || response.status
    );

    throw new APIError(
      502,
      &quot;Unable to authenticate with Google services.&quot;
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
    &quot;Authorization&quot;,
    `Bearer ${accessToken}`
  );

  headers.set(
    &quot;Content-Type&quot;,
    &quot;application/json&quot;
  );

  const response = await fetch(
    url,
    {
      ...options,
      headers
    }
  );

  const text = await response.text();

  let data = null;

  if (text) {

    try {

      data = JSON.parse(text);

    } catch {

      data = {
        raw: text
      };

    }

  }

  if (!response.ok) {

    console.error(
      &quot;Firestore request failed:&quot;,
      response.status,
      data?.error?.status || &quot;UNKNOWN&quot;
    );

    if (response.status === 404) {

      throw new APIError(
        404,
        &quot;Firestore document or resource not found.&quot;
      );

    }

    if (
      response.status === 409 ||
      response.status === 412
    ) {

      throw new APIError(
        409,
        &quot;Database record changed. Please retry.&quot;
      );

    }

    if (
      response.status === 401 ||
      response.status === 403
    ) {

      throw new APIError(
        502,
        &quot;Firestore authorization failed. Check service account permissions.&quot;
      );

    }

    throw new APIError(
      502,
      &quot;Firestore database request failed.&quot;
    );

  }

  return data;

}


/* =========================================================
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
        method: &quot;GET&quot;
      }
    );

    return {
      data: decodeFirestoreDocument(document),

      updateTime: document.updateTime,

      createTime: document.createTime
    };

  } catch (error) {

    if (
      error instanceof APIError &amp;&amp;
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
      method: &quot;GET&quot;
    }
  );

  return (
    response.documents || []
  ).map(document =&gt; {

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

    params.set(&quot;pageSize&quot;, &quot;1000&quot;);

    if (nextPageToken) {

      params.set(
        &quot;pageToken&quot;,
        nextPageToken
      );

    }

    const url =
      `${firestoreCollectionURL(collection)}?${params}`;

    const response = await firestoreRequest(
      env,
      url,
      {
        method: &quot;GET&quot;
      }
    );

    const pageDocuments =
      response.documents || [];

    documents.push(
      ...pageDocuments.map(document =&gt; {

        const decoded =
          decodeFirestoreDocument(document);

        return {
          ...decoded,
          _updateTime: document.updateTime
        };

      })
    );

    nextPageToken =
      response.nextPageToken || null;

    pageCount++;

  } while (
    nextPageToken &amp;&amp;
    pageCount &lt; 20
  );

  if (nextPageToken) {

    throw new APIError(
      500,
      &quot;Firestore collection exceeds the supported retrieval limit.&quot;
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
      &quot;Firestore commit requires at least one write.&quot;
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
      method: &quot;POST&quot;,

      body: JSON.stringify({
        writes
      })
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

  await firestoreCommit(
    env,
    [write]
  );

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
      &quot;Firestore update requires an updateTime precondition.&quot;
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

  await firestoreCommit(
    env,
    [write]
  );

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
      error instanceof APIError &amp;&amp;
      error.status === 409
    ) {

      throw new APIError(
        409,
        &quot;This record already exists.&quot;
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
      &quot;Firestore delete requires an updateTime precondition.&quot;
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

}


/* =========================================================
   VERIFY FIREBASE ID TOKEN — CORRECTED
========================================================= */

async function verifyFirebaseIdToken(token) {

  if (!token || token.length &lt; 20) {
    throw new APIError(
      401,
      &quot;Invalid authentication token.&quot;
    );
  }

  const apiKey = CONFIG.FIREBASE_WEB_API_KEY;

  if (!apiKey) {
    throw new APIError(
      500,
      &quot;Firebase Web API key is missing.&quot;
    );
  }

  const response = await fetch(
    &quot;https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=&quot; +
      encodeURIComponent(apiKey),
    {
      method: &quot;POST&quot;,
      headers: {
        &quot;Content-Type&quot;: &quot;application/json&quot;
      },
      body: JSON.stringify({
        idToken: token
      })
    }
  );

  let data;

  try {
    data = await response.json();
  } catch {
    throw new APIError(
      502,
      &quot;Firebase authentication service returned an invalid response.&quot;
    );
  }

  if (!response.ok) {
    console.error(
      &quot;Firebase token verification failed:&quot;,
      response.status,
      data.error?.message || &quot;UNKNOWN&quot;
    );

    throw new APIError(
      401,
      &quot;Firebase authentication token is invalid or expired.&quot;
    );
  }

  const user = data.users?.[0];

  if (!user || !user.localId) {
    throw new APIError(
      401,
      &quot;Firebase user could not be verified.&quot;
    );
  }

  return {
    uid: user.localId,

    email: normalizeEmail(user.email),

    emailVerified: user.emailVerified === true,

    phoneNumber: user.phoneNumber || null,

    provider: user.providerUserInfo?.[0]?.providerId || null
  };
}



/* =========================================================
   AUTHENTICATE REQUEST
========================================================= */

async function authenticateRequest(request) {

  const token = getBearerToken(request);

  return verifyFirebaseIdToken(token);

}


/* =========================================================
   GET MEMBER PROFILE
========================================================= */

async function getUserProfile(env, uid) {

  const result = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!result) {

    throw new APIError(
      404,
      &quot;Member profile not found.&quot;
    );

  }

  return result;

}


/* =========================================================
   AUTHENTICATE MEMBER
========================================================= */

async function authenticateMember(request, env) {

  const identity =
    await authenticateRequest(request);

  const profileResult =
    await getUserProfile(env, identity.uid);

  const profile = profileResult.data;

  const status = String(
    profile.status ||
    profile.accountStatus ||
    &quot;pending&quot;
  ).toLowerCase();

  if (
    [&quot;suspended&quot;, &quot;blocked&quot;, &quot;banned&quot;].includes(status)
  ) {

    throw new APIError(
      403,
      &quot;Your account is restricted.&quot;
    );

  }

  if (
    profile.uid &amp;&amp;
    profile.uid !== identity.uid
  ) {

    throw new APIError(
      403,
      &quot;Member identity mismatch.&quot;
    );

  }

  return {
    ...identity,

    profile,

    uid: identity.uid,

    profileUpdateTime:
      profileResult.updateTime
  };

}


/* =========================================================
   AUTHENTICATE ADMINISTRATOR
========================================================= */

async function authenticateAdmin(request, env) {

  const identity =
    await authenticateRequest(request);

  if (
    normalizeEmail(identity.email) !==
    CONFIG.ADMIN_EMAIL
  ) {

    throw new APIError(
      403,
      &quot;Administrator access denied.&quot;
    );

  }

  const profileResult =
    await getUserProfile(env, identity.uid);

  const profile = profileResult.data;

  if (
    String(profile.role || &quot;&quot;).toLowerCase() !==
    &quot;admin&quot;
  ) {

    throw new APIError(
      403,
      &quot;Administrator role is required.&quot;
    );

  }

  const status = String(
    profile.status ||
    profile.accountStatus ||
    &quot;active&quot;
  ).toLowerCase();

  if (
    [&quot;suspended&quot;, &quot;blocked&quot;, &quot;banned&quot;].includes(status)
  ) {

    throw new APIError(
      403,
      &quot;Administrator account is restricted.&quot;
    );

  }

  return {
    ...identity,

    uid: identity.uid,

    profile,

    role: &quot;admin&quot;
  };

}


/* =========================================================
   PART 2 COMPLETE
   NEXT: PART 3/9 — BALANCES, TRANSACTIONS,
   FIRESTORE ATOMIC OPERATIONS
========================================================= *//* =========================================================
   PART 3/9 — BALANCES &amp; FINANCIAL OPERATIONS
========================================================= */

/* =========================================================
   BALANCE HELPERS
========================================================= */

function getCashBalance(user) {
  const value = Number(user.cashBalance || 0);
  return Number.isFinite(value) &amp;&amp; value &gt;= 0 ? value : 0;
}

function getPointsBalance(user) {
  const value = Number(
    user.entertainmentPoints ??
    user.pointsBalance ??
    0
  );

  return Number.isFinite(value) &amp;&amp; value &gt;= 0 ? value : 0;
}

function assertPositiveAmount(amount, label = &quot;Amount&quot;) {
  const value = Number(amount);

  if (!Number.isFinite(value) || value &lt;= 0) {
    throw new APIError(400, `${label} must be greater than zero.`);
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
    status: data.status || &quot;completed&quot;,
    description: safeString(data.description || &quot;&quot;, 500),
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
    throw new APIError(404, &quot;Member account not found.&quot;);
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
    type: details.type || &quot;credit&quot;,
    amount,
    currency: CONFIG.CURRENCY,
    status: &quot;completed&quot;,
    description: details.description || &quot;Wallet credit&quot;,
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
    throw new APIError(404, &quot;Member account not found.&quot;);
  }

  const user = userResult.data;
  const currentBalance = getCashBalance(user);

  if (currentBalance &lt; amount) {
    throw new APIError(400, &quot;Insufficient wallet balance.&quot;);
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
    type: details.type || &quot;debit&quot;,
    amount,
    currency: CONFIG.CURRENCY,
    status: &quot;completed&quot;,
    description: details.description || &quot;Wallet debit&quot;,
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
  points = assertPositiveAmount(points, &quot;Points&quot;);

  const userResult = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!userResult) {
    throw new APIError(404, &quot;Member account not found.&quot;);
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
    type: details.type || &quot;points_reward&quot;,
    amount: points,
    currency: CONFIG.POINTS_CURRENCY,
    status: &quot;completed&quot;,
    description: details.description || &quot;Entertainment points reward&quot;,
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
  description = &quot;Refund&quot;
) {
  amount = assertPositiveAmount(amount);

  const userResult = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!userResult) {
    throw new APIError(404, &quot;Member account not found.&quot;);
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
    type: &quot;refund&quot;,
    amount,
    currency: CONFIG.CURRENCY,
    status: &quot;completed&quot;,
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
    &quot;pending&quot;
  ).toLowerCase();

  if (status !== &quot;active&quot;) {
    throw new APIError(
      403,
      &quot;Your account must be active to perform this operation.&quot;
    );
  }

  if (
    user.paymentStatus !== &quot;approved&quot; ||
    user.registrationStatus !== &quot;approved&quot;
  ) {
    throw new APIError(
      403,
      &quot;Your registration payment has not been approved.&quot;
    );
  }
}


/* =========================================================
   REFERRAL CODE GENERATOR
========================================================= */

function generateReferralCode() {
  const characters = &quot;ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789&quot;;

  let code = &quot;GT&quot;;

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
  const normalized = String(code || &quot;&quot;)
    .trim()
    .toUpperCase();

  if (!/^GT[A-Z0-9]{10}$/.test(normalized)) {
    throw new APIError(
      400,
      &quot;Invalid referral code.&quot;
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
      &quot;Referral code not found.&quot;
    );
  }

  const ownerUid = result.data.uid;

  if (!ownerUid) {
    throw new APIError(
      500,
      &quot;Referral code has no valid owner.&quot;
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

function generateTransactionReference(prefix = &quot;GT&quot;) {
  const randomPart = generateId()
    .replace(/-/g, &quot;&quot;)
    .slice(0, 16)
    .toUpperCase();

  return `${prefix}-${Date.now()}-${randomPart}`;
}


/* =========================================================
   PART 3 COMPLETE
   NEXT: PART 4/9 — MEMBER REGISTRATION,
   PROFILE AND DASHBOARD
========================================================= *//* =========================================================
   PART 4 — MEMBER OPERATIONS
   Registration, profile, dashboard, payments,
   referrals, deposits, withdrawals and notifications
========================================================= */

/* =========================================================
   1. MEMBER REGISTRATION
========================================================= */

async function registerMember(request, env) {
  const identity = await authenticateMember(request, env);
  const body = await readJSON(request);

  const uid = identity.uid;
  const email = String(body.email || identity.email || &quot;&quot;)
    .trim()
    .toLowerCase();

  const fullName = String(
    body.fullName || body.name || &quot;&quot;
  ).trim();

  const phone = String(body.phone || &quot;&quot;)
    .trim()
    .replace(/\s+/g, &quot;&quot;);

  const suppliedReferralCode = String(
    body.referralCode || body.sponsorCode || &quot;&quot;
  ).trim().toUpperCase();

  if (!fullName || fullName.length &lt; 2) {
    throw new APIError(&quot;Please enter your full name.&quot;, 400);
  }

  if (!email) {
    throw new APIError(&quot;A valid email address is required.&quot;, 400);
  }

  if (
    identity.email &amp;&amp;
    identity.email.toLowerCase() !== email
  ) {
    throw new APIError(
      &quot;The submitted email does not match your authenticated account.&quot;,
      403
    );
  }

  if (!phone) {
    throw new APIError(&quot;A phone number is required.&quot;, 400);
  }

  const existingProfile = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (existingProfile) {
    throw new APIError(
      &quot;This account is already registered.&quot;,
      409
    );
  }

  let sponsorUid = null;
  let sponsorProfile = null;

  if (suppliedReferralCode) {
    const referralOwner = await getReferralOwner(
      env,
      suppliedReferralCode
    );

    if (!referralOwner) {
      throw new APIError(
        &quot;The referral code is invalid.&quot;,
        400
      );
    }

    sponsorUid = referralOwner.uid;

    if (sponsorUid === uid) {
      throw new APIError(
        &quot;You cannot use your own referral code.&quot;,
        400
      );
    }

    sponsorProfile = await firestoreGet(
      env,
      CONFIG.COLLECTIONS.USERS,
      sponsorUid
    );

    if (!sponsorProfile) {
      throw new APIError(
        &quot;The referral account could not be found.&quot;,
        400
      );
    }

    if (
      sponsorProfile.status === &quot;suspended&quot; ||
      sponsorProfile.status === &quot;blocked&quot; ||
      sponsorProfile.status === &quot;banned&quot;
    ) {
      throw new APIError(
        &quot;This referral account cannot be used.&quot;,
        400
      );
    }
  }

  const referralCode = await generateReferralCode(env);

  const now = new Date().toISOString();

  const profile = {
    uid,
    fullName,
    name: fullName,
    email,
    phone,

    role: &quot;member&quot;,

    status: &quot;pending&quot;,
    accountStatus: &quot;pending&quot;,

    registrationStatus: &quot;pending&quot;,
    paymentStatus: &quot;pending&quot;,

    registrationFee: CONFIG.REGISTRATION_FEE,

    cashBalance: 0,
    entertainmentPoints: 0,
    pointsBalance: 0,

    referralCode,
    sponsorUid,
    sponsorCode: suppliedReferralCode || null,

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
        fields: encodeFirestoreFields(
          referralCodeDocument
        )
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
      referralCode: suppliedReferralCode,
      status: &quot;pending&quot;,
      commissionStatus: &quot;pending&quot;,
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

  return successResponse({
    message: &quot;Registration completed. Payment approval is required.&quot;,
    uid,
    referralCode,
    registrationFee: CONFIG.REGISTRATION_FEE,
    registrationStatus: &quot;pending&quot;,
    paymentStatus: &quot;pending&quot;,
    status: &quot;pending&quot;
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
      fullName: profile.fullName || profile.name || &quot;&quot;,
      name: profile.name || profile.fullName || &quot;&quot;,
      email: profile.email || auth.email || &quot;&quot;,
      phone: profile.phone || &quot;&quot;,

      role: profile.role || &quot;member&quot;,
      status: profile.status || &quot;pending&quot;,

      registrationStatus:
        profile.registrationStatus || &quot;pending&quot;,

      paymentStatus:
        profile.paymentStatus || &quot;pending&quot;,

      referralCode: profile.referralCode || &quot;&quot;,
      sponsorCode: profile.sponsorCode || &quot;&quot;,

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
      body.fullName || body.name || &quot;&quot;
    ).trim();

    if (fullName.length &lt; 2 || fullName.length &gt; 100) {
      throw new APIError(
        &quot;The name must contain between 2 and 100 characters.&quot;,
        400
      );
    }

    allowedFields.fullName = fullName;
    allowedFields.name = fullName;
  }

  if (body.phone !== undefined) {
    const phone = String(body.phone || &quot;&quot;)
      .trim()
      .replace(/\s+/g, &quot;&quot;);

    if (phone.length &lt; 7 || phone.length &gt; 20) {
      throw new APIError(
        &quot;Please enter a valid phone number.&quot;,
        400
      );
    }

    allowedFields.phone = phone;
  }

  if (Object.keys(allowedFields).length === 0) {
    throw new APIError(
      &quot;No valid profile information was provided.&quot;,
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
    message: &quot;Profile updated successfully.&quot;,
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

  const referrals = allReferrals.filter(
    item =&gt; item.sponsorUid === uid
  );

  const commissions = allCommissions.filter(
    item =&gt;
      item.referrerUid === uid ||
      item.sponsorUid === uid
  );

  const transactions = allTransactions
    .filter(item =&gt; item.uid === uid)
    .sort(sortNewest)
    .slice(0, 10);

  const notifications = allNotifications
    .filter(item =&gt;
      item.uid === uid ||
      item.targetUid === uid ||
      item.audience === &quot;all&quot;
    )
    .sort(sortNewest)
    .slice(0, 10);

  const referralEarnings = commissions.reduce(
    (total, item) =&gt; {
      if (item.status === &quot;approved&quot; || item.status === &quot;paid&quot;) {
        return total + Number(item.amount || 0);
      }

      return total;
    },
    0
  );

  const today = new Date().toISOString().slice(0, 10);

  const tasksToday = transactions.filter(item =&gt;
    item.type === &quot;task_reward&quot; &amp;&amp;
    String(item.createdAt || &quot;&quot;).slice(0, 10) === today
  ).length;

  return successResponse({
    user: {
      uid,
      fullName: profile.fullName || profile.name || &quot;&quot;,
      email: profile.email || auth.email || &quot;&quot;,
      phone: profile.phone || &quot;&quot;,
      role: profile.role || &quot;member&quot;,
      status: profile.status || &quot;pending&quot;,
      registrationStatus:
        profile.registrationStatus || &quot;pending&quot;,
      paymentStatus:
        profile.paymentStatus || &quot;pending&quot;,
      referralCode: profile.referralCode || &quot;&quot;
    },

    balances: {
      cashBalance: getCashBalance(profile),
      entertainmentPoints: getPointsBalance(profile),
      referralEarnings
    },

    referrals: {
      total: referrals.length,
      active: referrals.filter(
        item =&gt; item.status === &quot;active&quot;
      ).length,
      pending: referrals.filter(
        item =&gt; item.status === &quot;pending&quot;
      ).length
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
}


/* =========================================================
   5. SUBMIT REGISTRATION PAYMENT
========================================================= */

async function submitRegistrationPayment(request, env) {
  const auth = await authenticateMember(request, env);
  const body = await readJSON(request);

  const profile = auth.profile;

  if (
    profile.paymentStatus === &quot;approved&quot; &amp;&amp;
    profile.registrationStatus === &quot;approved&quot;
  ) {
    throw new APIError(
      &quot;Your registration payment has already been approved.&quot;,
      409
    );
  }

  const method = String(body.method || &quot;&quot;).trim();
  const reference = String(
    body.reference || body.transactionReference || &quot;&quot;
  ).trim();

  const amount = Number(
    body.amount || CONFIG.REGISTRATION_FEE
  );

  if (!CONFIG.PAYMENT_METHODS.includes(method)) {
    throw new APIError(
      &quot;The selected payment method is not supported.&quot;,
      400
    );
  }

  if (amount !== CONFIG.REGISTRATION_FEE) {
    throw new APIError(
      `The registration fee must be ${CONFIG.REGISTRATION_FEE} FC.`,
      400
    );
  }

  if (!reference || reference.length &lt; 3) {
    throw new APIError(
      &quot;A valid payment reference is required.&quot;,
      400
    );
  }

  const existingPayments = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS
  );

  const alreadyPending = existingPayments.some(item =&gt;
    item.uid === auth.uid &amp;&amp;
    item.status === &quot;pending&quot;
  );

  if (alreadyPending) {
    throw new APIError(
      &quot;You already have a registration payment awaiting review.&quot;,
      409
    );
  }

  const paymentId = crypto.randomUUID();
  const now = new Date().toISOString();

  const payment = {
    uid: auth.uid,
    userId: auth.uid,
    fullName: profile.fullName || profile.name || &quot;&quot;,
    email: profile.email || auth.email || &quot;&quot;,

    amount,
    currency: &quot;FC&quot;,
    method,
    reference,

    status: &quot;pending&quot;,
    type: &quot;registration&quot;,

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
    message: &quot;Registration payment submitted for review.&quot;,
    paymentId,
    amount,
    status: &quot;pending&quot;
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

  const referrals = allReferrals
    .filter(item =&gt; item.sponsorUid === auth.uid)
    .sort(sortNewest);

  const commissions = allCommissions
    .filter(item =&gt;
      item.referrerUid === auth.uid ||
      item.sponsorUid === auth.uid
    )
    .sort(sortNewest);

  return successResponse({
    referralCode: auth.profile.referralCode || &quot;&quot;,
    referrals,
    commissions,
    totals: {
      referrals: referrals.length,
      active: referrals.filter(
        item =&gt; item.status === &quot;active&quot;
      ).length,
      pending: referrals.filter(
        item =&gt; item.status === &quot;pending&quot;
      ).length,
      earned: commissions.reduce(
                 (sum, item) =&gt;
          [&quot;approved&quot;, &quot;paid&quot;].includes(item.status)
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
  const method = String(body.method || &quot;&quot;).trim();
  const reference = String(
    body.reference || body.transactionReference || &quot;&quot;
  ).trim();

  if (!CONFIG.PAYMENT_METHODS.includes(method)) {
    throw new APIError(
      &quot;The selected deposit method is not supported.&quot;,
      400
    );
  }

  if (!reference || reference.length &lt; 3) {
    throw new APIError(
      &quot;A valid transaction reference is required.&quot;,
      400
    );
  }

  const depositId = crypto.randomUUID();
  const now = new Date().toISOString();

  const deposit = {
    uid: auth.uid,
    userId: auth.uid,
    amount,
    currency: &quot;FC&quot;,
    method,
    reference,
    status: &quot;pending&quot;,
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
    message: &quot;Deposit request submitted for admin review.&quot;,
    depositId,
    amount,
    status: &quot;pending&quot;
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
    .filter(item =&gt; item.uid === auth.uid)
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

  if (amount &lt; CONFIG.MIN_WITHDRAWAL) {
    throw new APIError(
      `The minimum withdrawal is ${CONFIG.MIN_WITHDRAWAL} FC.`,
      400
    );
  }

  const method = String(body.method || &quot;&quot;).trim();

  if (!CONFIG.PAYMENT_METHODS.includes(method)) {
    throw new APIError(
      &quot;The selected withdrawal method is not supported.&quot;,
      400
    );
  }

  const accountName = String(
    body.accountName || body.name || &quot;&quot;
  ).trim();

  const accountNumber = String(
    body.accountNumber || body.phone || &quot;&quot;
  ).trim();

  if (!accountName || !accountNumber) {
    throw new APIError(
      &quot;The account holder name and account number are required.&quot;,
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
    currency: &quot;FC&quot;,
    method,
    accountName,
    accountNumber,
    status: &quot;pending&quot;,
    createdAt: now,
    updatedAt: now
  };

  const transaction = {
    uid: auth.uid,
    type: &quot;withdrawal_request&quot;,
    direction: &quot;debit&quot;,
    amount,
    currency: &quot;FC&quot;,
    status: &quot;pending&quot;,
    description: &quot;Withdrawal request&quot;,
    referenceId: withdrawalId,
    createdAt: now
  };

  const currentBalance = getCashBalance(auth.profile);

  if (currentBalance &lt; amount) {
    throw new APIError(
      &quot;Insufficient wallet balance.&quot;,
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
        fieldPaths: [&quot;cashBalance&quot;, &quot;updatedAt&quot;]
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
    message: &quot;Withdrawal request submitted successfully.&quot;,
    withdrawalId,
    amount,
    remainingBalance: newBalance,
    status: &quot;pending&quot;,
    note: &quot;The transfer is processed manually after admin approval.&quot;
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
    .filter(item =&gt; item.uid === auth.uid)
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
    .filter(item =&gt; item.uid === auth.uid)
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
    .filter(item =&gt;
      item.uid === auth.uid ||
      item.targetUid === auth.uid ||
      item.audience === &quot;all&quot;
    )
    .sort(sortNewest);

  return successResponse({
    notifications,
    total: notifications.length,
    unread: notifications.filter(
      item =&gt; item.read !== true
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
      &quot;Notification ID is required.&quot;,
      400
    );
  }

  const notification = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId
  );

  if (!notification) {
    throw new APIError(
      &quot;Notification not found.&quot;,
      404
    );
  }

  const belongsToMember =
    notification.uid === auth.uid ||
    notification.targetUid === auth.uid ||
    notification.audience === &quot;all&quot;;

  if (!belongsToMember) {
    throw new APIError(
      &quot;You cannot access this notification.&quot;,
      403
    );
  }

  const notificationDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId
  );

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId,
    {
      read: true,
      readAt: new Date().toISOString()
    },
    notificationDocument._updateTime
  );

  return successResponse({
    message: &quot;Notification marked as read.&quot;
  });
}


/* =========================================================
   END OF PART 4
   NEXT: PART 5 — ADMIN DASHBOARD AND USER MANAGEMENT
========================================================= *//* =========================================================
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
   2. GET ADMIN DASHBOARD STATISTICS
========================================================= */

async function getAdminDashboard(request, env) {
  const admin = await authenticateAdmin(request, env);

  const [
    users,
    registrationPayments,
    deposits,
    withdrawals,
    referrals,
    commissions,
    transactions,
    notifications
  ] = await Promise.all([
    firestoreGetAll(env, CONFIG.COLLECTIONS.USERS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.DEPOSITS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.WITHDRAWALS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REFERRALS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.TRANSACTIONS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.NOTIFICATIONS)
  ]);

  const activeUsers = users.filter(
    user =&gt; user.status === &quot;active&quot;
  );

  const pendingUsers = users.filter(
    user =&gt;
      user.status === &quot;pending&quot; ||
      user.registrationStatus === &quot;pending&quot;
  );

  const suspendedUsers = users.filter(
    user =&gt;
      user.status === &quot;suspended&quot; ||
      user.status === &quot;blocked&quot; ||
      user.status === &quot;banned&quot;
  );

  const approvedRegistrationPayments =
    registrationPayments.filter(
      item =&gt; item.status === &quot;approved&quot;
    );

  const pendingRegistrationPayments =
    registrationPayments.filter(
      item =&gt; item.status === &quot;pending&quot;
    );

  const pendingDeposits = deposits.filter(
    item =&gt; item.status === &quot;pending&quot;
  );

  const approvedDeposits = deposits.filter(
    item =&gt; item.status === &quot;approved&quot;
  );

  const pendingWithdrawals = withdrawals.filter(
    item =&gt; item.status === &quot;pending&quot;
  );

  const paidWithdrawals = withdrawals.filter(
    item =&gt; item.status === &quot;paid&quot;
  );

  const totalApprovedDeposits = approvedDeposits.reduce(
    (sum, item) =&gt; sum + Number(item.amount || 0),
    0
  );

  const totalPaidWithdrawals = paidWithdrawals.reduce(
    (sum, item) =&gt; sum + Number(item.amount || 0),
    0
  );

  const totalRegistrationRevenue =
    approvedRegistrationPayments.reduce(
      (sum, item) =&gt; sum + Number(item.amount || 0),
      0
    );

  const recentUsers = [...users]
    .sort(sortNewest)
    .slice(0, 10);

  const recentTransactions = [...transactions]
    .sort(sortNewest)
    .slice(0, 10);

  return successResponse({
    admin: {
      uid: admin.uid,
      email: admin.email
    },

    statistics: {
      totalUsers: users.length,
      activeUsers: activeUsers.length,
      pendingUsers: pendingUsers.length,
      suspendedUsers: suspendedUsers.length,

      totalReferrals: referrals.length,
      totalCommissions: commissions.length,

      totalRegistrationPayments:
        registrationPayments.length,

      pendingRegistrationPayments:
        pendingRegistrationPayments.length,

      approvedRegistrationPayments:
        approvedRegistrationPayments.length,

      pendingDeposits: pendingDeposits.length,
      approvedDeposits: approvedDeposits.length,

      pendingWithdrawals: pendingWithdrawals.length,
      paidWithdrawals: paidWithdrawals.length,

      totalTransactions: transactions.length,
      totalNotifications: notifications.length,

      totalRegistrationRevenue,
      totalApprovedDeposits,
      totalPaidWithdrawals
    },

    recentUsers,
    recentTransactions
  });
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
      &quot;User ID is required.&quot;,
      400
    );
  }

  const [
    user,
    referrals,
    commissions,
    transactions,
    registrationPayments,
    deposits,
    withdrawals
  ] = await Promise.all([
    firestoreGet(env, CONFIG.COLLECTIONS.USERS, targetUid),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REFERRALS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.TRANSACTIONS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.DEPOSITS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.WITHDRAWALS)
  ]);

  if (!user) {
    throw new APIError(
      &quot;User not found.&quot;,
      404
    );
  }

  return successResponse({
    user: {
      ...user,
      uid: targetUid
    },

    referrals: referrals.filter(
      item =&gt;
        item.sponsorUid === targetUid ||
        item.referredUid === targetUid
    ),

    commissions: commissions.filter(
      item =&gt;
        item.referrerUid === targetUid ||
        item.sponsorUid === targetUid ||
        item.referredUid === targetUid
    ),

    transactions: transactions.filter(
      item =&gt; item.uid === targetUid
    ).sort(sortNewest),

    registrationPayments: registrationPayments.filter(
      item =&gt; item.uid === targetUid
    ).sort(sortNewest),

    deposits: deposits.filter(
      item =&gt; item.uid === targetUid
    ).sort(sortNewest),

    withdrawals: withdrawals.filter(
      item =&gt; item.uid === targetUid
    ).sort(sortNewest),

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
      &quot;User ID is required.&quot;,
      400
    );
  }

  if (targetUid === admin.uid) {
    throw new APIError(
      &quot;You cannot change your own administrator account status.&quot;,
      403
    );
  }

  const allowedStatuses = [
    &quot;active&quot;,
    &quot;suspended&quot;,
    &quot;blocked&quot;,
    &quot;banned&quot;
  ];

  const status = String(body.status || &quot;&quot;)
    .trim()
    .toLowerCase();

  if (!allowedStatuses.includes(status)) {
    throw new APIError(
      &quot;Invalid account status.&quot;,
      400
    );
  }

  const user = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    targetUid
  );

  if (!user) {
    throw new APIError(
      &quot;User not found.&quot;,
      404
    );
  }

  if (
    status === &quot;active&quot; &amp;&amp;
    (
      user.paymentStatus !== &quot;approved&quot; ||
      user.registrationStatus !== &quot;approved&quot;
    )
  ) {
    throw new APIError(
      &quot;The user must have an approved registration payment before activation.&quot;,
      400
    );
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
    user._updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    &quot;USER_STATUS_UPDATED&quot;,
    targetUid,
    {
      previousStatus: user.status || &quot;unknown&quot;,
      newStatus: status
    }
  );

  return successResponse({
    message: &quot;User account status updated.&quot;,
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
      &quot;User ID is required.&quot;,
      400
    );
  }

  const user = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    targetUid
  );

  if (!user) {
    throw new APIError(
      &quot;User not found.&quot;,
      404
    );
  }

  const updates = {};

  if (body.fullName !== undefined || body.name !== undefined) {
    const fullName = String(
      body.fullName || body.name || &quot;&quot;
    ).trim();

    if (fullName.length &lt; 2 || fullName.length &gt; 100) {
      throw new APIError(
        &quot;Invalid user name.&quot;,
        400
      );
    }

    updates.fullName = fullName;
    updates.name = fullName;
  }

  if (body.phone !== undefined) {
    const phone = String(body.phone || &quot;&quot;)
      .trim()
      .replace(/\s+/g, &quot;&quot;);

    if (phone.length &lt; 7 || phone.length &gt; 20) {
      throw new APIError(
        &quot;Invalid phone number.&quot;,
        400
      );
    }

    updates.phone = phone;
  }

  if (body.role !== undefined) {
    const role = String(body.role).trim().toLowerCase();

    if (role !== &quot;member&quot;) {
      throw new APIError(
        &quot;Administrator roles cannot be assigned through this endpoint.&quot;,
        403
      );
    }

    updates.role = &quot;member&quot;;
  }

  if (Object.keys(updates).length === 0) {
    throw new APIError(
      &quot;No supported user fields were provided.&quot;,
      400
    );
  }

  updates.updatedAt = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.USERS,
    targetUid,
    updates,
    user._updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    &quot;USER_PROFILE_UPDATED&quot;,
    targetUid,
    {
      fields: Object.keys(updates)
    }
  );

  return successResponse({
    message: &quot;User information updated.&quot;,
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
        item =&gt;
          item.status === &quot;approved&quot; ||
          item.status === &quot;paid&quot;
      ).length,

      pendingCommissions: commissions.filter(
        item =&gt; item.status === &quot;pending&quot;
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
   PART 6 — REGISTRATION APPROVAL, DEPOSITS
   AND REFERRAL COMMISSIONS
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
  if (!recipientUid || amount &lt;= 0) {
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

  const recipient = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    recipientUid
  );

  if (!recipient || recipient.status !== &quot;active&quot;) {
    return false;
  }

  const recipientUpdateTime = recipient._updateTime;

  if (!recipientUpdateTime) {
    throw new APIError(
      &quot;Unable to verify referral account version.&quot;,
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
    currency: &quot;FC&quot;,
    status: &quot;approved&quot;,
    createdAt: now,
    updatedAt: now
  };

  const transactionId = `referral_${commissionId}`;

  const transaction = {
    uid: recipientUid,
    type: &quot;referral_commission&quot;,
    direction: &quot;credit&quot;,
    amount,
    currency: &quot;FC&quot;,
    status: &quot;completed&quot;,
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
        fieldPaths: [&quot;cashBalance&quot;, &quot;updatedAt&quot;]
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
  let currentSponsorUid = activatedUser.sponsorUid || null;

  for (let level = 1; level &lt;= 3; level++) {
    if (!currentSponsorUid) {
      break;
    }

    const sponsor = await firestoreGet(
      env,
      CONFIG.COLLECTIONS.USERS,
      currentSponsorUid
    );

    if (!sponsor) {
      break;
    }

    const amount = Number(
      levels[`LEVEL_${level}`] || 0
    );

    if (amount &gt; 0 &amp;&amp; sponsor.status === &quot;active&quot;) {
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
    const referral = await firestoreGet(
      env,
      CONFIG.COLLECTIONS.REFERRALS,
      referralId
    );

    if (referral) {
      await firestoreUpdateIfUnchanged(
        env,
        CONFIG.COLLECTIONS.REFERRALS,
        referralId,
        {
          status: &quot;active&quot;,
          commissionStatus: &quot;processed&quot;,
          activatedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        referral._updateTime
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
    throw new APIError(
      &quot;Registration payment ID is required.&quot;,
      400
    );
  }

  const payment = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
    paymentId
  );

  if (!payment) {
    throw new APIError(
      &quot;Registration payment not found.&quot;,
      404
    );
  }

  if (payment.status === &quot;approved&quot;) {
    throw new APIError(
      &quot;This registration payment has already been approved.&quot;,
      409
    );
  }

  if (payment.status !== &quot;pending&quot;) {
    throw new APIError(
      &quot;Only pending registration payments can be approved.&quot;,
      400
    );
  }

  const uid = payment.uid || payment.userId;

  if (!uid) {
    throw new APIError(
      &quot;The payment does not contain a valid user ID.&quot;,
      400
    );
  }

  const user = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!user) {
    throw new APIError(
      &quot;The associated user account was not found.&quot;,
      404
    );
  }

  const amount = Number(payment.amount || 0);

  if (amount !== CONFIG.REGISTRATION_FEE) {
    throw new APIError(
      &quot;The registration payment amount is incorrect.&quot;,
      400
    );
  }

  const now = new Date().toISOString();

  const approvedPayment = {
    status: &quot;approved&quot;,
    approvedBy: admin.uid,
    approvedAt: now,
    updatedAt: now
  };

  const activatedUser = {
    paymentStatus: &quot;approved&quot;,
    registrationStatus: &quot;approved&quot;,
    status: &quot;active&quot;,
    accountStatus: &quot;active&quot;,
    activatedAt: now,
    updatedAt: now
  };

  const writes = [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
          paymentId
        ),
        fields: encodeFirestoreFields(approvedPayment)
      },
      updateMask: {
        fieldPaths: [
          &quot;status&quot;,
          &quot;approvedBy&quot;,
          &quot;approvedAt&quot;,
          &quot;updatedAt&quot;
        ]
      },
      currentDocument: {
        updateTime: payment._updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields(activatedUser)
      },
      updateMask: {
        fieldPaths: [
          &quot;paymentStatus&quot;,
          &quot;registrationStatus&quot;,
          &quot;status&quot;,
          &quot;accountStatus&quot;,
          &quot;activatedAt&quot;,
          &quot;updatedAt&quot;
        ]
      },
      currentDocument: {
        updateTime: user._updateTime
      }
    }
  ];

  await firestoreCommit(env, writes);

  const updatedUser = {
    ...user,
    ...activatedUser,
    uid
  };

  await createAdminLog(
    env,
    admin.uid,
    &quot;REGISTRATION_PAYMENT_APPROVED&quot;,
    uid,
    {
      paymentId,
      amount
    }
  );

  await processReferralCommissions(
    env,
    updatedUser
  );

  return successResponse({
    message: &quot;Registration payment approved. User activated.&quot;,
    paymentId,
    uid,
    amount,
    paymentStatus: &quot;approved&quot;,
    registrationStatus: &quot;approved&quot;,
    accountStatus: &quot;active&quot;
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
    throw new APIError(
      &quot;Registration payment ID is required.&quot;,
      400
    );
  }

  const payment = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
    paymentId
  );

  if (!payment) {
    throw new APIError(
      &quot;Registration payment not found.&quot;,
      404
    );
  }

  if (payment.status !== &quot;pending&quot;) {
    throw new APIError(
      &quot;Only pending registration payments can be rejected.&quot;,
      400
    );
  }

  const reason = String(
    body.reason || &quot;Payment not approved by administrator.&quot;
  ).trim();

  const now = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
    paymentId,
    {
      status: &quot;rejected&quot;,
      rejectionReason: reason,
      rejectedBy: admin.uid,
      rejectedAt: now,
      updatedAt: now
    },
    payment._updateTime
  );

  const uid = payment.uid || payment.userId;

  if (uid) {
    const user = await firestoreGet(
      env,
      CONFIG.COLLECTIONS.USERS,
      uid
    );

    if (user &amp;&amp; user.paymentStatus !== &quot;approved&quot;) {
      await firestoreUpdateIfUnchanged(
        env,
        CONFIG.COLLECTIONS.USERS,
        uid,
        {
          paymentStatus: &quot;rejected&quot;,
          registrationStatus: &quot;pending&quot;,
          status: &quot;pending&quot;,
          accountStatus: &quot;pending&quot;,
          updatedAt: now
        },
        user._updateTime
      );
    }
  }

  await createAdminLog(
    env,
    admin.uid,
    &quot;REGISTRATION_PAYMENT_REJECTED&quot;,
    uid || null,
    {
      paymentId,
      reason
    }
  );

  return successResponse({
    message: &quot;Registration payment rejected.&quot;,
    paymentId,
    status: &quot;rejected&quot;,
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
      item =&gt; item.status === &quot;pending&quot;
    ).length,

    approved: payments.filter(
      item =&gt; item.status === &quot;approved&quot;
    ).length,

    rejected: payments.filter(
      item =&gt; item.status === &quot;rejected&quot;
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
      &quot;Deposit ID is required.&quot;,
      400
    );
  }

  const deposit = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.DEPOSITS,
    depositId
  );

  if (!deposit) {
    throw new APIError(
      &quot;Deposit request not found.&quot;,
      404
    );
  }

  if (deposit.status !== &quot;pending&quot;) {
    throw new APIError(
      &quot;Only pending deposits can be approved.&quot;,
      400
    );
  }

  const uid = deposit.uid || deposit.userId;
  const amount = assertPositiveAmount(deposit.amount);

  const user = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!user) {
    throw new APIError(
      &quot;Deposit owner account not found.&quot;,
      404
    );
  }

  assertMemberCanTransact(user);

  const transactionId = `deposit_${depositId}`;
  const now = new Date().toISOString();

  const newBalance = getCashBalance(user) + amount;

  const transaction = {
    uid,
    type: &quot;deposit&quot;,
    direction: &quot;credit&quot;,
    amount,
    currency: &quot;FC&quot;,
    status: &quot;completed&quot;,
    description: &quot;Approved deposit&quot;,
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
        fieldPaths: [&quot;cashBalance&quot;, &quot;updatedAt&quot;]
      },
      currentDocument: {
        updateTime: user._updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.DEPOSITS,
          depositId
        ),
        fields: encodeFirestoreFields({
          status: &quot;approved&quot;,
          approvedBy: admin.uid,
          approvedAt: now,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: [
          &quot;status&quot;,
          &quot;approvedBy&quot;,
          &quot;approvedAt&quot;,
          &quot;updatedAt&quot;
        ]
      },
      currentDocument: {
        updateTime: deposit._updateTime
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
    &quot;DEPOSIT_APPROVED&quot;,
    uid,
    {
      depositId,
      amount
    }
  );

  return successResponse({
    message: &quot;Deposit approved and wallet credited.&quot;,
    depositId,
    uid,
    amount,
    newBalance,
    status: &quot;approved&quot;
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
      &quot;Deposit ID is required.&quot;,
      400
    );
  }

  const deposit = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.DEPOSITS,
    depositId
  );

  if (!deposit) {
    throw new APIError(
      &quot;Deposit request not found.&quot;,
      404
    );
  }

  if (deposit.status !== &quot;pending&quot;) {
    throw new APIError(
      &quot;Only pending deposits can be rejected.&quot;,
      400
    );
  }

  const reason = String(
    body.reason || &quot;Deposit not approved.&quot;
  ).trim();

  const now = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.DEPOSITS,
    depositId,
    {
      status: &quot;rejected&quot;,
      rejectionReason: reason,
      rejectedBy: admin.uid,
      rejectedAt: now,
      updatedAt: now
    },
    deposit._updateTime
  );

  const uid = deposit.uid || deposit.userId;

  await createAdminLog(
    env,
    admin.uid,
    &quot;DEPOSIT_REJECTED&quot;,
    uid || null,
    {
      depositId,
      reason
    }
  );

  return successResponse({
    message: &quot;Deposit rejected.&quot;,
    depositId,
    status: &quot;rejected&quot;,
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
      item =&gt; item.status === &quot;pending&quot;
    ).length,

    approved: deposits.filter(
      item =&gt; item.status === &quot;approved&quot;
    ).length,

    rejected: deposits.filter(
      item =&gt; item.status === &quot;rejected&quot;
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
      item =&gt; item.status === &quot;pending&quot;
    ).length,

    approved: withdrawals.filter(
      item =&gt; item.status === &quot;approved&quot;
    ).length,

    rejected: withdrawals.filter(
      item =&gt; item.status === &quot;rejected&quot;
    ).length,

    paid: withdrawals.filter(
      item =&gt; item.status === &quot;paid&quot;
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
    throw new APIError(
      &quot;Withdrawal ID is required.&quot;,
      400
    );
  }

  const withdrawal = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId
  );

  if (!withdrawal) {
    throw new APIError(
      &quot;Withdrawal request not found.&quot;,
      404
    );
  }

  if (withdrawal.status !== &quot;pending&quot;) {
    throw new APIError(
      &quot;Only pending withdrawals can be approved.&quot;,
      400
    );
  }

  const now = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId,
    {
      status: &quot;approved&quot;,
      approvedBy: admin.uid,
      approvedAt: now,
      updatedAt: now
    },
    withdrawal._updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    &quot;WITHDRAWAL_APPROVED&quot;,
    withdrawal.uid || withdrawal.userId || null,
    {
      withdrawalId,
      amount: Number(withdrawal.amount || 0)
    }
  );

  return successResponse({
    message: &quot;Withdrawal approved. Payment must be processed manually.&quot;,
    withdrawalId,
    status: &quot;approved&quot;,
    amount: Number(withdrawal.amount || 0)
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
      &quot;Withdrawal ID is required.&quot;,
      400
    );
  }

  const withdrawal = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId
  );

  if (!withdrawal) {
    throw new APIError(
      &quot;Withdrawal request not found.&quot;,
      404
    );
  }

  if (withdrawal.status !== &quot;pending&quot; &amp;&amp;
      withdrawal.status !== &quot;approved&quot;) {
    throw new APIError(
      &quot;This withdrawal cannot be rejected.&quot;,
      400
    );
  }

  const uid = withdrawal.uid || withdrawal.userId;

  const user = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!user) {
    throw new APIError(
      &quot;Withdrawal owner account not found.&quot;,
      404
    );
  }

  const amount = assertPositiveAmount(withdrawal.amount);
  const reason = String(
    body.reason || &quot;Withdrawal request rejected.&quot;
  ).trim();

  const now = new Date().toISOString();

  const newBalance = getCashBalance(user) + amount;

  const transactionId = `withdrawal_refund_${withdrawalId}`;

  const transaction = {
    uid,
    type: &quot;withdrawal_refund&quot;,
    direction: &quot;credit&quot;,
    amount,
    currency: &quot;FC&quot;,
    status: &quot;completed&quot;,
    description: &quot;Withdrawal refund&quot;,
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
        fieldPaths: [&quot;cashBalance&quot;, &quot;updatedAt&quot;]
      },
      currentDocument: {
        updateTime: user._updateTime
              }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.WITHDRAWALS,
          withdrawalId
        ),
        fields: encodeFirestoreFields({
          status: &quot;rejected&quot;,
          rejectionReason: reason,
          rejectedBy: admin.uid,
          rejectedAt: now,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: [
          &quot;status&quot;,
          &quot;rejectionReason&quot;,
          &quot;rejectedBy&quot;,
          &quot;rejectedAt&quot;,
          &quot;updatedAt&quot;
        ]
      },
      currentDocument: {
        updateTime: withdrawal._updateTime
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
    &quot;WITHDRAWAL_REJECTED&quot;,
    uid,
    {
      withdrawalId,
      amount,
      reason
    }
  );

  return successResponse({
    message: &quot;Withdrawal rejected and funds refunded.&quot;,
    withdrawalId,
    status: &quot;rejected&quot;,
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
      &quot;Withdrawal ID is required.&quot;,
      400
    );
  }

  const withdrawal = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId
  );

  if (!withdrawal) {
    throw new APIError(
      &quot;Withdrawal request not found.&quot;,
      404
    );
  }

  if (withdrawal.status !== &quot;approved&quot;) {
    throw new APIError(
      &quot;Only approved withdrawals can be marked as paid.&quot;,
      400
    );
  }

  const transferReference = String(
    body.transferReference || body.reference || &quot;&quot;
  ).trim();

  if (!transferReference) {
    throw new APIError(
      &quot;Enter the transfer reference before marking this withdrawal as paid.&quot;,
      400
    );
  }

  const now = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId,
    {
      status: &quot;paid&quot;,
      transferReference,
      paidBy: admin.uid,
      paidAt: now,
      updatedAt: now
    },
    withdrawal._updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    &quot;WITHDRAWAL_MARKED_PAID&quot;,
    withdrawal.uid || withdrawal.userId || null,
    {
      withdrawalId,
      amount: Number(withdrawal.amount || 0),
      transferReference
    }
  );

  return successResponse({
    message: &quot;Withdrawal marked as paid.&quot;,
    withdrawalId,
    status: &quot;paid&quot;,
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
      &quot;Withdrawal ID is required.&quot;,
      400
    );
  }

  const withdrawal = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId
  );

  if (!withdrawal) {
    throw new APIError(
      &quot;Withdrawal request not found.&quot;,
      404
    );
  }

  const uid = withdrawal.uid || withdrawal.userId;

  const user = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  return successResponse({
    withdrawal,
    user: user
      ? {
          uid,
          fullName: user.fullName || user.name || &quot;&quot;,
          email: user.email || &quot;&quot;,
          phone: user.phone || &quot;&quot;,
          status: user.status || &quot;unknown&quot;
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
    item =&gt; item.status === &quot;pending&quot;
  );

  const approved = withdrawals.filter(
    item =&gt; item.status === &quot;approved&quot;
  );

  const rejected = withdrawals.filter(
    item =&gt; item.status === &quot;rejected&quot;
  );

  const paid = withdrawals.filter(
    item =&gt; item.status === &quot;paid&quot;
  );

  const sumAmounts = items =&gt;
    items.reduce(
      (sum, item) =&gt; sum + Number(item.amount || 0),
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


/* =========================================================
   1. GET AVAILABLE MEMBER TASKS
========================================================= */

async function getMemberTasks(request, env) {
  const auth = await authenticateMember(request, env);

  const allTasks = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASKS
  );

  const allSubmissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS
  );

  const today = new Date().toISOString().slice(0, 10);

  const completedToday = allSubmissions.filter(item =&gt;
    item.uid === auth.uid &amp;&amp;
    item.status === &quot;approved&quot; &amp;&amp;
    String(item.createdAt || &quot;&quot;).slice(0, 10) === today
  ).length;

  const tasks = allTasks
    .filter(item =&gt;
      item.status === &quot;active&quot; &amp;&amp;
      item.enabled !== false
    )
    .sort(sortNewest);

  return successResponse({
    tasks,
    total: tasks.length,

    dailyProgress: {
      completed: completedToday,
      limit: CONFIG.DAILY_TASK_LIMIT,
      remaining: Math.max(
        0,
        CONFIG.DAILY_TASK_LIMIT - completedToday
      )
    },

    rewardPerTask: CONFIG.TASK_REWARD_POINTS,
    rewardType: &quot;entertainment_points&quot;,
    pointsAreCash: false
  });
}


/* =========================================================
   2. SUBMIT A TASK FOR REVIEW
========================================================= */

async function submitMemberTask(request, env) {
  const auth = await authenticateMember(request, env);
  const body = await readJSON(request);

  assertMemberCanTransact(auth.profile);

  const taskId = String(body.taskId || &quot;&quot;).trim();

  if (!taskId) {
    throw new APIError(
      &quot;Task ID is required.&quot;,
      400
    );
  }

  const task = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASKS,
    taskId
  );

  if (!task || task.status !== &quot;active&quot; || task.enabled === false) {
    throw new APIError(
      &quot;This task is not available.&quot;,
      404
    );
  }

  const allSubmissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS
  );

  const today = new Date().toISOString().slice(0, 10);

  const todaysSubmissions = allSubmissions.filter(item =&gt;
    item.uid === auth.uid &amp;&amp;
    String(item.createdAt || &quot;&quot;).slice(0, 10) === today &amp;&amp;
    [&quot;pending&quot;, &quot;approved&quot;].includes(item.status)
  );

  if (todaysSubmissions.length &gt;= CONFIG.DAILY_TASK_LIMIT) {
    throw new APIError(
      &quot;You have reached your daily task limit.&quot;,
      400
    );
  }

  const alreadySubmitted = todaysSubmissions.some(
    item =&gt; item.taskId === taskId
  );

  if (alreadySubmitted) {
    throw new APIError(
      &quot;You have already submitted this task today.&quot;,
      409
    );
  }

  const proof = String(
    body.proof || body.proofUrl || body.description || &quot;&quot;
  ).trim();

  if (!proof || proof.length &lt; 3) {
    throw new APIError(
      &quot;Please provide proof of task completion.&quot;,
      400
    );
  }

  if (proof.length &gt; 2000) {
    throw new APIError(
      &quot;Task proof is too long.&quot;,
      400
    );
  }

  const submissionId = crypto.randomUUID();
  const now = new Date().toISOString();

  const submission = {
    uid: auth.uid,
    taskId,
    taskTitle: task.title || task.name || &quot;Task&quot;,
    proof,
    rewardPoints: CONFIG.TASK_REWARD_POINTS,
    status: &quot;pending&quot;,
    createdAt: now,
    updatedAt: now
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    submissionId,
    submission
  );

  return successResponse({
    message: &quot;Task submitted successfully. Awaiting admin review.&quot;,
    submissionId,
    status: &quot;pending&quot;,
    rewardPoints: CONFIG.TASK_REWARD_POINTS
  }, 201);
}


/* =========================================================
   3. GET MEMBER TASK SUBMISSIONS
========================================================= */

async function getMemberTaskSubmissions(request, env) {
  const auth = await authenticateMember(request, env);

  const allSubmissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS
  );

  const submissions = allSubmissions
    .filter(item =&gt; item.uid === auth.uid)
    .sort(sortNewest);

  return successResponse({
    submissions,
    total: submissions.length,

    pending: submissions.filter(
      item =&gt; item.status === &quot;pending&quot;
    ).length,

    approved: submissions.filter(
      item =&gt; item.status === &quot;approved&quot;
    ).length,

    rejected: submissions.filter(
      item =&gt; item.status === &quot;rejected&quot;
    ).length
  });
}


/* =========================================================
   4. GET ALL ADMIN TASKS
========================================================= */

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


/* =========================================================
   5. CREATE TASK
========================================================= */

async function createAdminTask(request, env) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  const title = String(body.title || body.name || &quot;&quot;).trim();
  const description = String(body.description || &quot;&quot;).trim();
  const category = String(body.category || &quot;daily&quot;).trim();

  if (!title || title.length &lt; 3) {
    throw new APIError(
      &quot;Task title must contain at least 3 characters.&quot;,
      400
    );
  }

  if (title.length &gt; 120 || description.length &gt; 2000) {
    throw new APIError(
      &quot;Task information is too long.&quot;,
      400
    );
  }

  const allowedCategories = [
    &quot;daily&quot;,
    &quot;video&quot;,
    &quot;social&quot;,
    &quot;survey&quot;,
    &quot;other&quot;
  ];

  if (!allowedCategories.includes(category)) {
    throw new APIError(
      &quot;Invalid task category.&quot;,
      400
    );
  }

  const taskId = crypto.randomUUID();
  const now = new Date().toISOString();

  const task = {
    title,
    name: title,
    description,
    category,
    rewardPoints: CONFIG.TASK_REWARD_POINTS,
    status: &quot;active&quot;,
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
    &quot;TASK_CREATED&quot;,
    null,
    {
      taskId,
      title,
      category
    }
  );

  return successResponse({
    message: &quot;Task created successfully.&quot;,
    taskId,
    task
  }, 201);
}


/* =========================================================
   6. UPDATE TASK
========================================================= */

async function updateAdminTask(
  request,
  env,
  taskId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!taskId) {
    throw new APIError(
      &quot;Task ID is required.&quot;,
      400
    );
  }

  const task = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASKS,
    taskId
  );

  if (!task) {
    throw new APIError(
      &quot;Task not found.&quot;,
      404
    );
  }

  const updates = {};

  if (body.title !== undefined) {
    const title = String(body.title).trim();

    if (title.length &lt; 3 || title.length &gt; 120) {
      throw new APIError(
        &quot;Invalid task title.&quot;,
        400
      );
    }

    updates.title = title;
    updates.name = title;
  }

  if (body.description !== undefined) {
    const description = String(body.description).trim();

    if (description.length &gt; 2000) {
      throw new APIError(
        &quot;Task description is too long.&quot;,
        400
      );
    }

    updates.description = description;
  }

  if (body.category !== undefined) {
    const category = String(body.category).trim();

    if (![
      &quot;daily&quot;,
      &quot;video&quot;,
      &quot;social&quot;,
      &quot;survey&quot;,
      &quot;other&quot;
    ].includes(category)) {
      throw new APIError(
        &quot;Invalid task category.&quot;,
        400
      );
    }

    updates.category = category;
  }

  if (body.status !== undefined) {
    const status = String(body.status).trim();

    if (![&quot;active&quot;, &quot;inactive&quot;, &quot;disabled&quot;].includes(status)) {
      throw new APIError(
        &quot;Invalid task status.&quot;,
        400
      );
    }

    updates.status = status;
    updates.enabled = status === &quot;active&quot;;
  }

  if (Object.keys(updates).length === 0) {
    throw new APIError(
      &quot;No valid task updates were provided.&quot;,
      400
    );
  }

  updates.updatedAt = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.TASKS,
    taskId,
    updates,
    task._updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    &quot;TASK_UPDATED&quot;,
    null,
    {
      taskId,
      fields: Object.keys(updates)
    }
  );

  return successResponse({
    message: &quot;Task updated successfully.&quot;,
    taskId,
    updatedFields: Object.keys(updates)
  });
}


/* =========================================================
   7. GET ALL TASK SUBMISSIONS FOR ADMIN
========================================================= */

async function getAdminTaskSubmissions(request, env) {
  await authenticateAdmin(request, env);

  const submissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS
  );

  submissions.sort(sortNewest);

  return successResponse({
    submissions,
    total: submissions.length,

    pending: submissions.filter(
      item =&gt; item.status === &quot;pending&quot;
    ).length,

    approved: submissions.filter(
      item =&gt; item.status === &quot;approved&quot;
    ).length,

    rejected: submissions.filter(
      item =&gt; item.status === &quot;rejected&quot;
    ).length
  });
}


/* =========================================================
   8. APPROVE TASK SUBMISSION
========================================================= */

async function approveTaskSubmission(
  request,
  env,
  submissionId
) {
  const admin = await authenticateAdmin(request, env);

  if (!submissionId) {
    throw new APIError(
      &quot;Submission ID is required.&quot;,
      400
    );
  }

  const submission = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    submissionId
  );

  if (!submission) {
    throw new APIError(
      &quot;Task submission not found.&quot;,
      404
    );
  }

  if (submission.status !== &quot;pending&quot;) {
    throw new APIError(
      &quot;Only pending task submissions can be approved.&quot;,
      400
    );
  }

  const uid = submission.uid;

  const user = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!user) {
    throw new APIError(
      &quot;Member account not found.&quot;,
      404
    );
  }

  assertMemberCanTransact(user);

  const points = CONFIG.TASK_REWARD_POINTS;
  const newBalance = getPointsBalance(user) + points;

  const now = new Date().toISOString();
  const transactionId = `task_reward_${submissionId}`;

  const transaction = {
    uid,
    type: &quot;task_reward&quot;,
    direction: &quot;credit&quot;,
    amount: points,
    currency: &quot;POINTS&quot;,
    status: &quot;completed&quot;,
    description: &quot;Approved task reward&quot;,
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
          &quot;entertainmentPoints&quot;,
          &quot;pointsBalance&quot;,
          &quot;updatedAt&quot;
        ]
      },
      currentDocument: {
        updateTime: user._updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
          submissionId
        ),
        fields: encodeFirestoreFields({
          status: &quot;approved&quot;,
          approvedBy: admin.uid,
          approvedAt: now,
          awardedPoints: points,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: [
          &quot;status&quot;,
          &quot;approvedBy&quot;,
          &quot;approvedAt&quot;,
          &quot;awardedPoints&quot;,
          &quot;updatedAt&quot;
        ]
      },
      currentDocument: {
        updateTime: submission._updateTime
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
    &quot;TASK_SUBMISSION_APPROVED&quot;,
    uid,
    {
      submissionId,
      points
    }
  );

  return successResponse({
    message: &quot;Task approved. Entertainment points awarded.&quot;,
    submissionId,
    uid,
    awardedPoints: points,
    newPointsBalance: newBalance
  });
}


/* =========================================================
   9. REJECT TASK SUBMISSION
========================================================= */

async function rejectTaskSubmission(
  request,
  env,
  submissionId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!submissionId) {
    throw new APIError(
      &quot;Submission ID is required.&quot;,
      400
    );
  }

  const submission = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    submissionId
  );

  if (!submission) {
    throw new APIError(
      &quot;Task submission not found.&quot;,
      404
    );
  }

  if (submission.status !== &quot;pending&quot;) {
    throw new APIError(
      &quot;Only pending submissions can be rejected.&quot;,
      400
    );
  }

  const reason = String(
    body.reason || &quot;Task proof was not accepted.&quot;
  ).trim();

  const now = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    submissionId,
    {
      status: &quot;rejected&quot;,
      rejectionReason: reason,
      rejectedBy: admin.uid,
      rejectedAt: now,
      updatedAt: now
    },
    submission._updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    &quot;TASK_SUBMISSION_REJECTED&quot;,
    submission.uid || null,
    {
      submissionId,
      reason
    }
  );

  return successResponse({
    message: &quot;Task submission rejected.&quot;,
    submissionId,
    status: &quot;rejected&quot;,
    reason
  });
}


/* =========================================================
   10. CREATE ADMIN NOTIFICATION
========================================================= */

async function createAdminNotification(request, env) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  const title = String(body.title || &quot;&quot;).trim();
  const message = String(body.message || body.body || &quot;&quot;).trim();

  const audience = String(
    body.audience || &quot;all&quot;
       ).trim();

  const targetUid = body.targetUid
    ? String(body.targetUid).trim()
    : null;

  if (!title || title.length &lt; 2) {
    throw new APIError(
      &quot;Notification title is required.&quot;,
      400
    );
  }

  if (!message || message.length &lt; 2) {
    throw new APIError(
      &quot;Notification message is required.&quot;,
      400
    );
  }

  if (title.length &gt; 120 || message.length &gt; 2000) {
    throw new APIError(
      &quot;Notification content is too long.&quot;,
      400
    );
  }

  if (![&quot;all&quot;, &quot;member&quot;].includes(audience)) {
    throw new APIError(
      &quot;Invalid notification audience.&quot;,
      400
    );
  }

  if (audience === &quot;member&quot; &amp;&amp; !targetUid) {
    throw new APIError(
      &quot;A target member ID is required.&quot;,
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
        &quot;Target member not found.&quot;,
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
    uid: audience === &quot;member&quot; ? targetUid : null,
    targetUid: audience === &quot;member&quot; ? targetUid : null,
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
    &quot;NOTIFICATION_CREATED&quot;,
    targetUid,
    {
      notificationId,
      audience,
      title
    }
  );

  return successResponse({
    message: &quot;Notification created successfully.&quot;,
    notificationId,
    audience
  }, 201);
}


/* =========================================================
   11. DELETE ADMIN NOTIFICATION
========================================================= */

async function deleteAdminNotification(
  request,
  env,
  notificationId
) {
  const admin = await authenticateAdmin(request, env);

  if (!notificationId) {
    throw new APIError(
      &quot;Notification ID is required.&quot;,
      400
    );
  }

  const notification = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId
  );

  if (!notification) {
    throw new APIError(
      &quot;Notification not found.&quot;,
      404
    );
  }

  await firestoreDelete(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId
  );

  await createAdminLog(
    env,
    admin.uid,
    &quot;NOTIFICATION_DELETED&quot;,
    notification.targetUid || notification.uid || null,
    {
      notificationId
    }
  );

  return successResponse({
    message: &quot;Notification deleted successfully.&quot;,
    notificationId
  });
}


/* =========================================================
   12. GET ADMIN SYSTEM SUMMARY
========================================================= */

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
      status: &quot;online&quot;,
      registrationFee: CONFIG.REGISTRATION_FEE,
      minimumWithdrawal: CONFIG.MIN_WITHDRAWAL,
      taskRewardPoints: CONFIG.TASK_REWARD_POINTS,
      dailyTaskLimit: CONFIG.DAILY_TASK_LIMIT
    },

    counts: {
      users: users.length,
      activeUsers: users.filter(
        item =&gt; item.status === &quot;active&quot;
      ).length,

      tasks: tasks.length,
      activeTasks: tasks.filter(
        item =&gt; item.status === &quot;active&quot;
      ).length,

      taskSubmissions: submissions.length,
      pendingSubmissions: submissions.filter(
        item =&gt; item.status === &quot;pending&quot;
      ).length,

      notifications: notifications.length,
      transactions: transactions.length
    }
  });
}


/* =========================================================
   END OF PART 8
   PART 9 — MAIN WORKER, ROUTES AND ERROR HANDLING
========================================================= *//* =========================================================
   PART 9 — MAIN WORKER, API ROUTES AND ERROR HANDLING
========================================================= */


/* =========================================================
   1. ROUTE PARAMETER HELPER
========================================================= */

function getRouteId(path, pattern) {
  const match = path.match(pattern);

  if (!match || !match[1]) {
    return null;
  }

  try {
    return decodeURIComponent(match[1]);
  } catch {
    throw new APIError(
      &quot;Invalid route parameter.&quot;,
      400
    );
  }
}


/* =========================================================
   2. METHOD NOT ALLOWED RESPONSE
========================================================= */

function methodNotAllowed() {
  return new Response(
    JSON.stringify({
      success: false,
      error: &quot;Method not allowed.&quot;
    }),
    {
      status: 405,
      headers: {
        &quot;Content-Type&quot;: &quot;application/json&quot;,
        &quot;Allow&quot;: &quot;GET, POST, PATCH, DELETE, OPTIONS&quot;
      }
    }
  );
}


/* =========================================================
   3. NOT FOUND RESPONSE
========================================================= */

function routeNotFound() {
  return new Response(
    JSON.stringify({
      success: false,
      error: &quot;API endpoint not found.&quot;
    }),
    {
      status: 404,
      headers: {
        &quot;Content-Type&quot;: &quot;application/json&quot;
      }
    }
  );
}


/* =========================================================
   4. MAIN API ROUTER
========================================================= */

async function handleAPI(request, env) {
  const url = new URL(request.url);

  // Normalize routes so /admin/users and /api/admin/users resolve identically.
  let path = url.pathname.replace(/\/+/g, &quot;/&quot;).replace(/\/+$/, &quot;&quot;) || &quot;/&quot;;
  if (path.startsWith(&quot;/admin/&quot;) || path.startsWith(&quot;/member/&quot;)) {
    path = &quot;/api&quot; + path;
  }

  // Backward-compatible aliases used by older GAEL TECH member pages.
  if (path === &quot;/api/member&quot;) path = &quot;/api/member/dashboard&quot;;
  if (path === &quot;/tasks&quot;) path = &quot;/api/member/tasks&quot;;
  if (path === &quot;/tasks/submit&quot;) path = &quot;/api/member/tasks/submit&quot;;
  if (path === &quot;/withdrawals&quot;) path = &quot;/api/member/withdrawals&quot;;

  const method = request.method.toUpperCase();

  /* -------------------------------------------------------
     HEALTH CHECK
  ------------------------------------------------------- */

  if (
    path === &quot;/&quot; ||
    path === &quot;/health&quot; ||
    path === &quot;/api/health&quot;
  ) {
    if (method !== &quot;GET&quot;) {
      return methodNotAllowed();
    }

    return successResponse({
      service: CONFIG.SERVICE,
      version: CONFIG.VERSION,
      status: &quot;online&quot;,
      verificationRequired: false,
      features: [
        &quot;firebase-authentication&quot;,
        &quot;member-registration&quot;,
        &quot;manual-registration-payment&quot;,
        &quot;admin-user-management&quot;,
        &quot;registration-payment-approval&quot;,
        &quot;deposit-management&quot;,
        &quot;withdrawal-management&quot;,
        &quot;referral-commissions&quot;,
        &quot;task-management&quot;,
        &quot;entertainment-points&quot;,
        &quot;member-notifications&quot;,
        &quot;admin-activity-logs&quot;
      ]
    });
  }


  /* =======================================================
     MEMBER REGISTRATION
  ======================================================= */

  if (
    path === &quot;/api/member/register&quot; &amp;&amp;
    method === &quot;POST&quot;
  ) {
    return registerMember(request, env);
  }


  /* =======================================================
     MEMBER PROFILE
  ======================================================= */

  if (
    path === &quot;/api/member/profile&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getMemberProfile(request, env);
  }

  if (
    path === &quot;/api/member/profile&quot; &amp;&amp;
    method === &quot;PATCH&quot;
  ) {
    return updateMemberProfile(request, env);
  }


  /* =======================================================
     MEMBER DASHBOARD
  ======================================================= */

  if (
    path === &quot;/api/member/dashboard&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getMemberDashboard(request, env);
  }


  /* =======================================================
     MEMBER REGISTRATION PAYMENT
  ======================================================= */

  if (
    path === &quot;/api/member/registration-payment&quot; &amp;&amp;
    method === &quot;POST&quot;
  ) {
    return submitRegistrationPayment(request, env);
  }


  /* =======================================================
     MEMBER REFERRALS
  ======================================================= */

  if (
    path === &quot;/api/member/referrals&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getMemberReferrals(request, env);
  }


  /* =======================================================
     MEMBER DEPOSITS
  ======================================================= */

  if (
    path === &quot;/api/member/deposits&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getMemberDeposits(request, env);
  }

  if (
    path === &quot;/api/member/deposits&quot; &amp;&amp;
    method === &quot;POST&quot;
  ) {
    return createDepositRequest(request, env);
  }


  /* =======================================================
     MEMBER WITHDRAWALS
  ======================================================= */

  if (
    path === &quot;/api/member/withdrawals&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getMemberWithdrawals(request, env);
  }

  if (
    path === &quot;/api/member/withdrawals&quot; &amp;&amp;
    method === &quot;POST&quot;
  ) {
    return createWithdrawalRequest(request, env);
  }


  /* =======================================================
     MEMBER TRANSACTIONS
  ======================================================= */

  if (
    path === &quot;/api/member/transactions&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getMemberTransactions(request, env);
  }


  /* =======================================================
     MEMBER NOTIFICATIONS
  ======================================================= */

  if (
    path === &quot;/api/member/notifications&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getMemberNotifications(request, env);
  }

  const memberNotificationReadId = getRouteId(
    path,
    /^\/api\/member\/notifications\/([^/]+)\/read$/
  );

  if (
    memberNotificationReadId &amp;&amp;
    method === &quot;POST&quot;
  ) {
    return markNotificationAsRead(
      request,
      env,
      memberNotificationReadId
    );
  }


  /* =======================================================
     MEMBER TASKS
  ======================================================= */

  if (
    path === &quot;/api/member/tasks&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getMemberTasks(request, env);
  }

  if (
    path === &quot;/api/member/tasks/submit&quot; &amp;&amp;
    method === &quot;POST&quot;
  ) {
    return submitMemberTask(request, env);
  }

  if (
    path === &quot;/api/member/task-submissions&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getMemberTaskSubmissions(request, env);
  }
/* =======================================================
   ADMIN DASHBOARD — COMPATIBILITY
======================================================= */

if (
  (
    path === &quot;/api/admin/dashboard&quot; ||
    path === &quot;/api/admin/overview&quot;
  ) &amp;&amp;
  method === &quot;GET&quot;
) {
  return getAdminDashboard(request, env);
}
  if (
    path === &quot;/api/admin/system&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getAdminSystemSummary(request, env);
  }


  /* =======================================================
     ADMIN USERS
  ======================================================= */

  if (
    path === &quot;/api/admin/users&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getAdminUsers(request, env);
  }

  const adminUserStatusId = getRouteId(
    path,
    /^\/api\/admin\/users\/([^/]+)\/status$/
  );

  if (
    adminUserStatusId &amp;&amp;
    method === &quot;PATCH&quot;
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
    adminUserDetailsId &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getAdminUserDetails(
      request,
      env,
      adminUserDetailsId
    );
  }

  if (
    adminUserDetailsId &amp;&amp;
    method === &quot;PATCH&quot;
  ) {
    return updateAdminUser(
      request,
      env,
      adminUserDetailsId
    );
  }


  /* =======================================================
     ADMIN REGISTRATION PAYMENTS
  ======================================================= */

  if (
    path === &quot;/api/admin/registration-payments&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getAdminRegistrationPayments(
      request,
      env
    );
  }

  const registrationPaymentApproveId = getRouteId(
    path,
    /^\/api\/admin\/registration-payments\/([^/]+)\/approve$/
  );

  if (
    registrationPaymentApproveId &amp;&amp;
    method === &quot;POST&quot;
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
    registrationPaymentRejectId &amp;&amp;
    method === &quot;POST&quot;
  ) {
    return rejectRegistrationPayment(
      request,
      env,
      registrationPaymentRejectId
    );
  }


  /* =======================================================
     ADMIN DEPOSITS
  ======================================================= */

  if (
    path === &quot;/api/admin/deposits&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getAdminDeposits(request, env);
  }

  const depositApproveId = getRouteId(
    path,
    /^\/api\/admin\/deposits\/([^/]+)\/approve$/
  );

  if (
    depositApproveId &amp;&amp;
    method === &quot;POST&quot;
  ) {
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

  if (
    depositRejectId &amp;&amp;
    method === &quot;POST&quot;
  ) {
    return rejectDeposit(
      request,
      env,
      depositRejectId
    );
  }


  /* =======================================================
     ADMIN WITHDRAWALS
  ======================================================= */

  if (
    path === &quot;/api/admin/withdrawals&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getAdminWithdrawals(request, env);
  }

  if (
    path === &quot;/api/admin/withdrawals/summary&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getWithdrawalSummary(request, env);
  }

  const withdrawalApproveId = getRouteId(
    path,
    /^\/api\/admin\/withdrawals\/([^/]+)\/approve$/
  );

  if (
    withdrawalApproveId &amp;&amp;
    method === &quot;POST&quot;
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
    withdrawalRejectId &amp;&amp;
    method === &quot;POST&quot;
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
    withdrawalPaidId &amp;&amp;
    method === &quot;POST&quot;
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
    withdrawalDetailsId &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getAdminWithdrawalDetails(
      request,
      env,
      withdrawalDetailsId
    );
  }


  /* =======================================================
     ADMIN REFERRALS
  ======================================================= */

  if (
    path === &quot;/api/admin/referrals&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getAdminReferrals(request, env);
  }


  /* =======================================================
     ADMIN TRANSACTIONS
  ======================================================= */

  if (
    path === &quot;/api/admin/transactions&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getAdminTransactions(request, env);
  }


  /* =======================================================
     ADMIN TASKS
  ======================================================= */

  if (
    path === &quot;/api/admin/tasks&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getAdminTasks(request, env);
  }

  if (
    path === &quot;/api/admin/tasks&quot; &amp;&amp;
    method === &quot;POST&quot;
  ) {
    return createAdminTask(request, env);
  }

  const adminTaskId = getRouteId(
    path,
    /^\/api\/admin\/tasks\/([^/]+)$/
  );

  if (
    adminTaskId &amp;&amp;
    method === &quot;PATCH&quot;
  ) {
    return updateAdminTask(
      request,
      env,
      adminTaskId
    );
  }


  /* =======================================================
     ADMIN TASK SUBMISSIONS
  ======================================================= */

  if (
    path === &quot;/api/admin/task-submissions&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getAdminTaskSubmissions(
      request,
      env
    );
  }

  const taskSubmissionApproveId = getRouteId(
    path,
    /^\/api\/admin\/task-submissions\/([^/]+)\/approve$/
  );

  if (
    taskSubmissionApproveId &amp;&amp;
    method === &quot;POST&quot;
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
    taskSubmissionRejectId &amp;&amp;
    method === &quot;POST&quot;
  ) {
    return rejectTaskSubmission(
      request,
      env,
      taskSubmissionRejectId
    );
  }


  /* =======================================================
     ADMIN NOTIFICATIONS
  ======================================================= */

  if (
    path === &quot;/api/admin/notifications&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getAdminNotifications(
      request,
      env
    );
  }

  if (
    path === &quot;/api/admin/notifications&quot; &amp;&amp;
    method === &quot;POST&quot;
  ) {
    return createAdminNotification(
      request,
      env
    );
  }

  const adminNotificationDeleteId = getRouteId(
    path,
    /^\/api\/admin\/notifications\/([^/]+)$/
  );

  if (
    adminNotificationDeleteId &amp;&amp;
    method === &quot;DELETE&quot;
  ) {
    return deleteAdminNotification(
      request,
      env,
      adminNotificationDeleteId
    );
  }


  /* =======================================================
     ADMIN ACTIVITY LOGS
  ======================================================= */

  if (
    path === &quot;/api/admin/activity-logs&quot; &amp;&amp;
    method === &quot;GET&quot;
  ) {
    return getAdminActivityLogs(
      request,
      env
    );
  }


  /* =======================================================
     UNKNOWN ROUTE
  ======================================================= */

  return routeNotFound();
}

/* =========================================================
   GAEL TECH WORKER — CORRECTED ENTRY POINT
========================================================= */

var worker_default = {
  async fetch(request, env, ctx) {

    // CORS preflight
    if (request.method === &quot;OPTIONS&quot;) {
      return handleOptions(request);
    }

    try {
      const response = await handleAPI(request, env);

      const headers = new Headers(response.headers);
      const cors = getCORSHeaders(request);

      for (const [key, value] of cors.entries()) {
        headers.set(key, value);
      }

      headers.set(&quot;X-Content-Type-Options&quot;, &quot;nosniff&quot;);
      headers.set(&quot;Cache-Control&quot;, &quot;no-store&quot;);

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
      });

    } catch (error) {

      console.error(&quot;GAEL TECH API ERROR:&quot;, error);

      const status =
        Number(error.status || error.statusCode) || 500;

      const safeStatus =
        status &gt;= 400 &amp;&amp; status &lt;= 599 ? status : 500;

      const message =
        safeStatus === 500
          ? &quot;An internal server error occurred.&quot;
          : error.message || &quot;Request failed.&quot;;

      const headers = new Headers({
        &quot;Content-Type&quot;: &quot;application/json; charset=utf-8&quot;,
        &quot;Cache-Control&quot;: &quot;no-store&quot;,
        &quot;X-Content-Type-Options&quot;: &quot;nosniff&quot;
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
</code></pre>
</body>
</html>
