// SPDX-License-Identifier: LicenseRef-Blockscout
// cspell:ignore Eaddress Ebool Euint

import type { Abi } from 'abitype';
import { toFunctionSelector } from 'viem';

import type {
  ContractAbiItemInput,
  MethodType,
  SmartContractMethod,
  SmartContractMethodConfidential,
  SmartContractMethodRead,
  SmartContractMethodRegular,
  SmartContractMethodWrite,
} from './types';

export const getNativeCoinValue = (value: unknown) => {
  if (typeof value !== 'string') {
    return BigInt(0);
  }

  return BigInt(value);
};

export const isMethod = (method: Abi[number]) =>
  (method.type === 'function' || method.type === 'fallback' || method.type === 'receive');

export const isReadMethod = (method: SmartContractMethod): method is SmartContractMethodRead =>
  (
    method.type === 'function' &&
    (method.constant || method.stateMutability === 'view' || method.stateMutability === 'pure')
  ) || (
    method.type === 'fallback' && method.stateMutability === 'view'
  );

export const isWriteMethod = (method: SmartContractMethod): method is SmartContractMethodWrite =>
  (method.type === 'function' || method.type === 'fallback' || method.type === 'receive') &&
    !isReadMethod(method);

export const isConfidentialMethodVariant = (method: SmartContractMethod): method is SmartContractMethodConfidential =>
  'is_confidential_variant' in method && method.is_confidential_variant;

const ENCRYPTED_INPUT_TYPES: Record<string, ContractAbiItemInput['type']> = {
  'struct InEbool': 'bool',
  'struct InEuint8': 'uint8',
  'struct InEuint16': 'uint16',
  'struct InEuint32': 'uint32',
  'struct InEuint64': 'uint64',
  'struct InEuint128': 'uint128',
  'struct InEaddress': 'address',
};

const getEncryptedInputPrimitiveType = (input: ContractAbiItemInput) => {
  if (input.type !== 'tuple' || !input.internalType) {
    return;
  }

  return ENCRYPTED_INPUT_TYPES[input.internalType];
};

export const hasDirectEncryptedInputs = (method: SmartContractMethodRegular) => {
  return method.type === 'function' && method.inputs.some((input) => Boolean(getEncryptedInputPrimitiveType(input)));
};

const getConfidentialInput = (input: ContractAbiItemInput): ContractAbiItemInput => {
  const primitiveType = getEncryptedInputPrimitiveType(input);

  if (!primitiveType) {
    return input;
  }

  return {
    name: `${ input.name || 'encrypted input' } plaintext`,
    type: primitiveType,
    internalType: primitiveType,
  };
};

export const getConfidentialMethodVariant = (method: SmartContractMethodRegular): SmartContractMethodConfidential | undefined => {
  if (method.type !== 'function' || !hasDirectEncryptedInputs(method)) {
    return;
  }

  return {
    ...method,
    inputs: method.inputs.map(getConfidentialInput),
    is_confidential_variant: true,
    original_item: method,
  };
};

export const enrichWithMethodId = (method: SmartContractMethodRegular): SmartContractMethodRegular => {
  if (method.type !== 'function') {
    return method;
  }

  try {
    return {
      ...method,
      method_id: toFunctionSelector(method),
    };
  } catch (error) {
    return {
      ...method,
      is_invalid: true,
    };
  }
};

export const addInputsToFallback = (method: SmartContractMethodRegular): SmartContractMethodRegular => {
  if (method.type === 'fallback') {
    return {
      ...method,
      inputs: [ { internalType: 'bytes', name: 'input', type: 'bytes' } ],
      outputs: [ { internalType: 'bytes', name: 'output', type: 'bytes' } ],
    };
  }

  return method;
};

const getNameForSorting = (method: SmartContractMethod) => {
  if ('name' in method) {
    return method.name;
  }

  return method.type === 'fallback' ? 'fallback' : 'receive';
};

export const formatAbi = (abi: Abi) => {

  const methods = abi.filter(isMethod) as Array<SmartContractMethodRegular>;

  return methods
    .map(enrichWithMethodId)
    .map(addInputsToFallback)
    .sort((a, b) => {
      const aName = getNameForSorting(a);
      const bName = getNameForSorting(b);
      return aName.localeCompare(bName);
    });
};

export const TYPE_FILTER_OPTIONS: Array<{ value: MethodType; title: string }> = [
  { value: 'all', title: 'All' },
  { value: 'read', title: 'Read' },
  { value: 'write', title: 'Write' },
];
