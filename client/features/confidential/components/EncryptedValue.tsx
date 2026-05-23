// SPDX-License-Identifier: LicenseRef-Blockscout

import { Box, Flex, HStack, Stack, Text } from '@chakra-ui/react';
import type { FheTypes } from '@cofhe/sdk';
import type { Permit } from '@cofhe/sdk/permits';
import React from 'react';

import useCofhePermits from 'client/features/confidential/hooks/useCofhePermits';

import { Badge } from 'toolkit/chakra/badge';
import { Button } from 'toolkit/chakra/button';
import { DialogBody, DialogContent, DialogHeader, DialogRoot } from 'toolkit/chakra/dialog';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger } from 'toolkit/chakra/menu';
import { Tooltip } from 'toolkit/chakra/tooltip';
import { TruncatedText } from 'toolkit/components/truncation/TruncatedText';
import CopyToClipboard from 'ui/shared/CopyToClipboard';

import { useCofhe } from '../context';

interface Props {
  ctHash: string;
  utype: FheTypes;
  encryptedPreview?: React.ReactNode;
  minimal?: boolean;
  renderDecryptedValue?: (value: string) => React.ReactNode;
  loading?: boolean;
}

const getErrorText = (error: unknown) => error instanceof Error ? error.message : 'Unable to decrypt value';
const shortHash = (value: string) => `${ value.slice(0, 8) }...${ value.slice(-6) }`;
const isDecryptablePermit = (permit: Permit) => permit.type === 'self' || permit.type === 'recipient';

const getPermitTypeColor = (type: Permit['type']) => {
  if (type === 'self') {
    return 'green';
  }

  if (type === 'recipient') {
    return 'purple';
  }

  return 'blue';
};

interface PermitOptionProps {
  permit: Permit;
  isActive: boolean;
  isDecrypting: boolean;
  onDecrypt: (permit: Permit) => void;
}

const PermitOption = ({ permit, isActive, isDecrypting, onDecrypt }: PermitOptionProps) => {
  const handleDecrypt = React.useCallback(() => {
    onDecrypt(permit);
  }, [ onDecrypt, permit ]);

  return (
    <Flex
      borderWidth="1px"
      borderColor="border.divider"
      borderRadius="base"
      p={ 3 }
      gap={ 3 }
      alignItems="center"
      justifyContent="space-between"
    >
      <Box minW={ 0 }>
        <HStack gap={ 2 } mb={ 1 } flexWrap="wrap">
          <Text fontWeight={ 600 } wordBreak="break-word">
            { permit.name || 'Unnamed permit' }
          </Text>
          <Badge colorPalette={ getPermitTypeColor(permit.type) }>
            { permit.type }
          </Badge>
          { isActive && <Badge colorPalette="green">active</Badge> }
        </HStack>
        <Text textStyle="xs" color="text.secondary">
          { shortHash(permit.hash) }
        </Text>
      </Box>
      <Button
        size="sm"
        variant="outline"
        onClick={ handleDecrypt }
        loading={ isDecrypting }
      >
        Decrypt
      </Button>
    </Flex>
  );
};

const EncryptedValue = ({ ctHash, utype, encryptedPreview, minimal, renderDecryptedValue, loading }: Props) => {
  const { client, isSupported } = useCofhe();
  const { activePermit, permits } = useCofhePermits();

  const [ decryptedValue, setDecryptedValue ] = React.useState<string>();
  const [ error, setError ] = React.useState<string>();
  const [ isDecrypting, setIsDecrypting ] = React.useState(false);
  const [ isPermitDialogOpen, setIsPermitDialogOpen ] = React.useState(false);
  const [ pollCount, setPollCount ] = React.useState(0);
  const decryptablePermits = React.useMemo(() => permits.filter(isDecryptablePermit), [ permits ]);
  const activeDecryptablePermit = activePermit && isDecryptablePermit(activePermit) ? activePermit : undefined;

  const decryptWithPermit = React.useCallback(async(permit: Permit | undefined) => {
    setError(undefined);
    setPollCount(0);

    if (!permit) {
      setError('Select a self or imported recipient permit before decrypting.');
      return;
    }

    setIsDecrypting(true);

    try {
      const result = await client
        .decryptForView(ctHash, utype)
        .withPermit(permit)
        .onPoll(() => setPollCount((count) => count + 1))
        .execute();

      setDecryptedValue(String(result));
      setIsPermitDialogOpen(false);
    } catch (error) {
      setError(getErrorText(error));
    } finally {
      setIsDecrypting(false);
    }
  }, [ client, ctHash, utype ]);

  const handleDecrypt = React.useCallback(() => {
    void decryptWithPermit(activeDecryptablePermit);
  }, [ activeDecryptablePermit, decryptWithPermit ]);

  const handlePermitDialogOpenChange = React.useCallback(({ open }: { open: boolean }) => {
    setIsPermitDialogOpen(open);
  }, []);

  const handleDecryptAsClick = React.useCallback(() => {
    setIsPermitDialogOpen(true);
  }, []);

  const handlePermitDecrypt = React.useCallback((permit: Permit) => {
    void decryptWithPermit(permit);
  }, [ decryptWithPermit ]);

  if (decryptedValue) {
    return (
      <Tooltip content={ ctHash } interactive>
        <Box as="span" color="green.500" fontWeight={ 600 } whiteSpace="nowrap">
          [{ renderDecryptedValue ? renderDecryptedValue(decryptedValue) : decryptedValue }]
        </Box>
      </Tooltip>
    );
  }

  return (
    <Flex direction="column" gap={ 2 } alignItems="flex-start" minW={ 0 } display={ minimal ? 'inline-flex' : 'flex' }>
      <Flex alignItems="center" gap={ 2 } minW={ 0 } flexWrap="wrap">
        { !minimal && <Badge colorPalette="purple" loading={ loading }>encrypted</Badge> }
        <MenuRoot>
          <MenuTrigger asChild>
            <Button
              size="2xs"
              variant="subtle"
              colorPalette="purple"
              minW={ 0 }
              maxW="100%"
              px={ 2 }
              py={ 1 }
              h="auto"
              borderWidth="1px"
              borderColor="purple.400"
              borderStyle="dashed"
              textAlign="left"
              disabled={ loading || !isSupported || isDecrypting }
              _hover={{ borderStyle: 'solid' }}
            >
              { encryptedPreview ?? <TruncatedText text={ ctHash } loading={ loading }/> }
            </Button>
          </MenuTrigger>
          <MenuContent>
            <MenuItem value="decrypt" onClick={ handleDecrypt } disabled={ loading || !isSupported }>
              Decrypt
            </MenuItem>
            <MenuItem
              value="decrypt-as"
              onClick={ handleDecryptAsClick }
              disabled={ loading || !isSupported || decryptablePermits.length === 0 }
            >
              Decrypt as
            </MenuItem>
          </MenuContent>
        </MenuRoot>
        { !minimal && <CopyToClipboard text={ ctHash } isLoading={ loading }/> }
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
      <DialogRoot open={ isPermitDialogOpen } onOpenChange={ handlePermitDialogOpenChange } size="sm">
        <DialogContent>
          <DialogHeader>Decrypt as</DialogHeader>
          <DialogBody>
            { decryptablePermits.length === 0 ? (
              <Text color="text.secondary">No self or imported recipient permits stored for this wallet on this chain.</Text>
            ) : (
              <Stack gap={ 3 }>
                { decryptablePermits.map((permit) => (
                  <PermitOption
                    key={ permit.hash }
                    permit={ permit }
                    isActive={ permit.hash === activePermit?.hash }
                    isDecrypting={ isDecrypting }
                    onDecrypt={ handlePermitDecrypt }
                  />
                )) }
              </Stack>
            ) }
          </DialogBody>
        </DialogContent>
      </DialogRoot>
    </Flex>
  );
};

export default React.memo(EncryptedValue);
