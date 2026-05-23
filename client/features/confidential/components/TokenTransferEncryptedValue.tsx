// SPDX-License-Identifier: LicenseRef-Blockscout

import type { FlexProps } from '@chakra-ui/react';
import { Flex } from '@chakra-ui/react';
import React from 'react';

import type { TokenTransfer } from 'client/slices/token-transfer/types/api';

import useApiQuery from 'client/api/hooks/useApiQuery';

import type { EntityProps as TokenEntityProps } from 'client/slices/token/components/entity/TokenEntity';
import TokenEntity from 'client/slices/token/components/entity/TokenEntity';

import AssetValue from 'ui/shared/value/AssetValue';
import ConfidentialValue from 'ui/shared/value/ConfidentialValue';

import {
  getFirstEncryptedValueFromDecodedLog,
  getMatchingDecodedLogEvent,
} from '../utils/encrypted-abi';
import EncryptedValue from './EncryptedValue';

interface Props extends Omit<FlexProps, 'children'> {
  transfer: TokenTransfer;
  loading?: boolean;
  showTokenSymbol?: boolean;
  tokenEntityProps?: Omit<TokenEntityProps, 'token'>;
}

const sameAddress = (left: string | undefined, right: string | undefined) => {
  return Boolean(left && right && left.toLowerCase() === right.toLowerCase());
};

const getLogIndex = (value: string) => {
  const index = Number(value);

  return Number.isNaN(index) ? undefined : index;
};

const TokenTransferEncryptedValue = ({ transfer, loading, showTokenSymbol, tokenEntityProps, ...rest }: Props) => {
  const tokenAddressHash = transfer.token?.address_hash;
  const logIndex = getLogIndex(transfer.log_index);

  const logsQuery = useApiQuery('general:tx_logs', {
    pathParams: { hash: transfer.transaction_hash ?? undefined },
    queryOptions: {
      enabled: Boolean(!loading && transfer.transaction_hash && tokenAddressHash && logIndex !== undefined),
      refetchOnMount: false,
    },
  });

  const matchedLog = React.useMemo(() => {
    return logsQuery.data?.items.find((log) => {
      return log.index === logIndex && sameAddress(log.address.hash, tokenAddressHash);
    });
  }, [ logIndex, logsQuery.data?.items, tokenAddressHash ]);

  const implementationAddressHash = matchedLog?.address.implementations?.find((item) => {
    return item.address_hash && !sameAddress(item.address_hash, matchedLog.address.hash);
  })?.address_hash;

  const contractQuery = useApiQuery('general:contract', {
    pathParams: { hash: matchedLog?.address.hash ?? tokenAddressHash },
    queryOptions: {
      enabled: Boolean(!loading && matchedLog?.decoded && (matchedLog?.address.hash || tokenAddressHash)),
      refetchOnMount: false,
    },
  });

  const implementationContractQuery = useApiQuery('general:contract', {
    pathParams: { hash: implementationAddressHash },
    queryOptions: {
      enabled: Boolean(!loading && matchedLog?.decoded && implementationAddressHash),
      refetchOnMount: false,
    },
  });

  const encryptedValue = React.useMemo(() => {
    if (!matchedLog?.decoded) {
      return;
    }

    const eventAbi =
      getMatchingDecodedLogEvent(implementationContractQuery.data?.abi, matchedLog.decoded) ??
      getMatchingDecodedLogEvent(contractQuery.data?.abi, matchedLog.decoded);

    return getFirstEncryptedValueFromDecodedLog(eventAbi, matchedLog.decoded);
  }, [ contractQuery.data?.abi, implementationContractQuery.data?.abi, matchedLog?.decoded ]);

  const renderDecryptedValue = React.useCallback((value: string) => {
    if (!transfer.token) {
      return value;
    }

    return (
      <AssetValue
        amount={ value }
        decimals={ transfer.token.decimals || '0' }
        exchangeRate={ transfer.token.exchange_rate }
        noTooltip
      />
    );
  }, [ transfer.token ]);

  return (
    <Flex
      display="inline-flex"
      alignItems="center"
      { ...rest }
    >
      { encryptedValue ? (
        <EncryptedValue
          ctHash={ encryptedValue.ctHash }
          utype={ encryptedValue.utype }
          encryptedPreview={ <ConfidentialValue loading={ loading }/> }
          minimal
          renderDecryptedValue={ renderDecryptedValue }
          loading={ loading }
        />
      ) : (
        <ConfidentialValue loading={ loading || logsQuery.isFetching || contractQuery.isFetching || implementationContractQuery.isFetching }/>
      ) }
      { showTokenSymbol && transfer.token && (
        <TokenEntity
          token={ transfer.token }
          noCopy
          onlySymbol
          flexShrink={ 0 }
          w="fit-content"
          ml={ 2 }
          icon={{ marginRight: 1 }}
          isLoading={ loading }
          { ...tokenEntityProps }
        />
      ) }
    </Flex>
  );
};

export default React.memo(TokenTransferEncryptedValue);
