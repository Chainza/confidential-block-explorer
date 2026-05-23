// SPDX-License-Identifier: LicenseRef-Blockscout

import { FheTypes } from '@cofhe/sdk';

type EncryptedInput = {
  ctHash: string;
  utype: FheTypes;
};

const HEX_32_REGEXP = /^0x[0-9a-fA-F]{64}$/;

const valueToString = (value: unknown) => {
  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (typeof value === 'number' || typeof value === 'string') {
    return String(value);
  }

  return undefined;
};

export const normalizeCtHash = (value: unknown) => {
  const text = valueToString(value);

  if (!text) {
    return;
  }

  if (HEX_32_REGEXP.test(text)) {
    return text;
  }

  try {
    const hex = BigInt(text).toString(16).padStart(64, '0');
    return `0x${ hex }`;
  } catch {
    return;
  }
};

export const getEncryptedHashFromDecodedParam = (name: string, type: string, value: unknown): EncryptedInput | undefined => {
  if (type !== 'uint256' || !name.toLowerCase().endsWith('_hash')) {
    return;
  }

  const ctHash = normalizeCtHash(value);

  if (!ctHash) {
    return;
  }

  return { ctHash, utype: FheTypes.Uint128 };
};
