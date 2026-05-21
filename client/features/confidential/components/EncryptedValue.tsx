// SPDX-License-Identifier: LicenseRef-Blockscout

import { Box, Flex, Text } from '@chakra-ui/react';
import type { FheTypes } from '@cofhe/sdk';
import React from 'react';

import useCofhePermits from 'client/features/confidential/hooks/useCofhePermits';

import { Badge } from 'toolkit/chakra/badge';
import { Button } from 'toolkit/chakra/button';
import { Tooltip } from 'toolkit/chakra/tooltip';
import { TruncatedText } from 'toolkit/components/truncation/TruncatedText';
import CopyToClipboard from 'ui/shared/CopyToClipboard';

import { useCofhe } from '../context';

interface Props {
  ctHash: string;
  utype: FheTypes;
  loading?: boolean;
}

const getErrorText = (error: unknown) => error instanceof Error ? error.message : 'Unable to decrypt value';

const EncryptedValue = ({ ctHash, utype, loading }: Props) => {
  const { client, isSupported } = useCofhe();
  const { activePermit } = useCofhePermits();

  const [ decryptedValue, setDecryptedValue ] = React.useState<string>();
  const [ error, setError ] = React.useState<string>();
  const [ isDecrypting, setIsDecrypting ] = React.useState(false);
  const [ pollCount, setPollCount ] = React.useState(0);

  const handleDecrypt = React.useCallback(async() => {
    setError(undefined);
    setPollCount(0);

    if (!activePermit) {
      setError('Select an active permit before decrypting.');
      return;
    }

    setIsDecrypting(true);

    try {
      const result = await client
        .decryptForView(ctHash, utype)
        .withPermit(activePermit)
        .onPoll(() => setPollCount((count) => count + 1))
        .execute();

      setDecryptedValue(String(result));
    } catch (error) {
      setError(getErrorText(error));
    } finally {
      setIsDecrypting(false);
    }
  }, [ activePermit, client, ctHash, utype ]);

  if (decryptedValue) {
    return (
      <Tooltip content={ ctHash } interactive>
        <Box as="span" color="green.500" fontWeight={ 600 } whiteSpace="nowrap">
          [{ decryptedValue }]
        </Box>
      </Tooltip>
    );
  }

  return (
    <Flex direction="column" gap={ 2 } alignItems="flex-start" minW={ 0 }>
      <Flex alignItems="center" gap={ 2 } minW={ 0 } flexWrap="wrap">
        <Badge colorPalette="purple" loading={ loading }>encrypted</Badge>
        <TruncatedText text={ ctHash } loading={ loading }/>
        <CopyToClipboard text={ ctHash } isLoading={ loading }/>
        <Button
          size="2xs"
          variant="outline"
          onClick={ handleDecrypt }
          loading={ isDecrypting }
          disabled={ loading || !isSupported }
        >
          Decrypt
        </Button>
      </Flex>
      { isDecrypting && (
        <Text textStyle="xs" color="text.secondary">
          Decrypting{ pollCount > 0 ? `, poll ${ pollCount }` : '' }...
        </Text>
      ) }
      { error && (
        <Text textStyle="xs" color="red.500">
          { error }
        </Text>
      ) }
    </Flex>
  );
};

export default React.memo(EncryptedValue);
