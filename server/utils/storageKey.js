'use strict';

// Guards for storage keys that came from a request or a stored row. The storage
// client puts a key into the request address as it is, with the service-role key,
// so ".." or an encoded step in it would point the call at another bucket.

const UUID = /[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/gi;

// Folders and a file name, nothing else: no "..", no empty part, no encoding, no query.
const isPlainKey = (key) =>
  typeof key === 'string' && /^\w[\w.-]*(?:\/\w[\w.-]*)*$/.test(key) && !/\n/.test(key);

// True when the key holds an account id that is not the owner's.
const namesOtherOwner = (key, ownerId) =>
  (String(key).match(UUID) || []).some((id) => id.toLowerCase() !== String(ownerId).toLowerCase());

// The two folder forms product uploads have used: products/<host>/… and <host>/…
const inOwnFolder = (key, ownerId) =>
  !!ownerId && isPlainKey(key) && !namesOtherOwner(key, ownerId) &&
  (key.startsWith(`${ownerId}/`) || key.startsWith(`products/${ownerId}/`));

// Exactly what uploadKycFile writes for this person.
const isKycKey = (key, userId) =>
  inOwnFolder(key, userId) &&
  /^(?:selfie|pan|aadhaar)_[a-z0-9_]+\.(?:jpg|png|webp|pdf)$/.test(key.slice(`${userId}/`.length));

module.exports = { isPlainKey, namesOtherOwner, inOwnFolder, isKycKey };
