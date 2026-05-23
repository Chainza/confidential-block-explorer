// SPDX-License-Identifier: LicenseRef-Blockscout

import { transformEncryptedReturnTypes, type Abi, type EncryptedReturnType } from '@cofhe/abi';
import type { FheTypes } from '@cofhe/sdk';
import type { AbiEvent, AbiParameter } from 'abitype';

import type { DecodedInput } from 'client/slices/log/types/api';

import { getEncryptedHashFromDecodedParam, normalizeCtHash } from './encrypted-input';

type EncryptedValue = {
  ctHash: string;
  utype: FheTypes;
};

const SYNTHETIC_FUNCTION_NAME = '__cofheLogValue';

const getDecodedSignatureName = (methodCall: string) => {
  const signatureStart = methodCall.indexOf('(');

  return signatureStart === -1 ? methodCall : methodCall.slice(0, signatureStart);
};

const isEncryptedReturnType = (value: unknown): value is EncryptedReturnType => {
  return Boolean(
    value &&
    typeof value === 'object' &&
    'ctHash' in value &&
    'utype' in value,
  );
};

export const getMatchingDecodedLogEvent = (abi: Abi | null | undefined, data: DecodedInput): AbiEvent | undefined => {
  if (!abi) {
    return;
  }

  const eventName = getDecodedSignatureName(data.method_call);

  return abi.find((item): item is AbiEvent => {
    if (item.type !== 'event' || item.name !== eventName) {
      return false;
    }

    if (item.inputs.length !== data.parameters.length) {
      return false;
    }

    return item.inputs.every((input, index) => input.type === data.parameters[index]?.type);
  });
};

export const getEncryptedValueFromAbiParam = (abiParameter: AbiParameter | undefined, value: unknown): EncryptedValue | undefined => {
  if (!abiParameter) {
    return;
  }

  const syntheticAbi = [ {
    type: 'function',
    name: SYNTHETIC_FUNCTION_NAME,
    inputs: [],
    outputs: [ abiParameter ],
    stateMutability: 'view',
  } ] satisfies Abi;

  try {
    const transformed = transformEncryptedReturnTypes(
      syntheticAbi,
      SYNTHETIC_FUNCTION_NAME,
      normalizeCtHash(value) ?? value,
    );

    if (!isEncryptedReturnType(transformed)) {
      return;
    }

    return {
      ctHash: normalizeCtHash(transformed.ctHash) ?? transformed.ctHash,
      utype: transformed.utype,
    };
  } catch {
    return;
  }
};

export const getEncryptedValueFromDecodedParam = (
  abiParameter: AbiParameter | undefined,
  decodedParam: DecodedInput['parameters'][number],
): EncryptedValue | undefined => {
  return getEncryptedValueFromAbiParam(abiParameter, decodedParam.value) ??
    getEncryptedHashFromDecodedParam(decodedParam.name, decodedParam.type, decodedParam.value);
};

export const getEncryptedValueFromContractResult = (abiParameter: AbiParameter | undefined, value: unknown): EncryptedValue | undefined => {
  if (!abiParameter || value === undefined || value === null) {
    return;
  }

  return getEncryptedValueFromAbiParam(abiParameter, value) ??
    getEncryptedHashFromDecodedParam(abiParameter.name || '', abiParameter.type, value);
};

export const getFirstEncryptedValueFromDecodedLog = (
  eventAbi: AbiEvent | undefined,
  data: DecodedInput | null | undefined,
): EncryptedValue | undefined => {
  return data?.parameters
    .map((param, index) => getEncryptedValueFromDecodedParam(eventAbi?.inputs[index], param))
    .find(Boolean);
};
