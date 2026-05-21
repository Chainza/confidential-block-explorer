// SPDX-License-Identifier: LicenseRef-Blockscout

import { Box, Flex, Grid, HStack, Stack, Text } from '@chakra-ui/react';
import type { Permit } from '@cofhe/sdk/permits';
import { PermitUtils } from '@cofhe/sdk/permits';
import React from 'react';
import { isAddress } from 'viem';

import AccountPageDescription from 'client/features/account/components/AccountPageDescription';
import useWallet from 'client/features/connect-wallet/hooks/useWallet';

import dayjs from 'lib/date/dayjs';
import { Badge } from 'toolkit/chakra/badge';
import { Button } from 'toolkit/chakra/button';
import { Input } from 'toolkit/chakra/input';
import { Textarea } from 'toolkit/chakra/textarea';
import { toaster } from 'toolkit/chakra/toaster';
import PageTitle from 'ui/shared/Page/PageTitle';

import { useCofhe } from '../../context';
import useCofhePermits from '../../hooks/useCofhePermits';

const ONE_DAY_SECONDS = 60 * 60 * 24;
const DEFAULT_EXPIRATION_DAYS = 30;

type PendingAction = 'self' | 'sharing' | 'import' | 'copy' | 'select' | 'remove' | undefined;

const getExpiration = () => Math.floor(Date.now() / 1000) + DEFAULT_EXPIRATION_DAYS * ONE_DAY_SECONDS;

const shortHash = (value: string) => `${ value.slice(0, 10) }...${ value.slice(-6) }`;

const getErrorMessage = (error: unknown) => error instanceof Error ? error.message : 'Unexpected error';

const getStatus = (permit: Permit) => {
  const validation = PermitUtils.isValid(permit);

  if (validation.valid) {
    return 'valid';
  }

  if (validation.error === 'expired') {
    return 'expired';
  }

  if (validation.error === 'not-signed') {
    return 'unsigned';
  }

  return 'invalid';
};

const getPermitTypeColor = (type: Permit['type']) => {
  if (type === 'self') {
    return 'green';
  }

  if (type === 'sharing') {
    return 'blue';
  }

  return 'purple';
};

const getPermitStatusColor = (status: ReturnType<typeof getStatus>) => {
  if (status === 'valid') {
    return 'green';
  }

  if (status === 'expired') {
    return 'red';
  }

  return 'orange';
};

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Box>
    <Text as="label" textStyle="sm" fontWeight="medium" color="text.secondary" mb={ 2 } display="block">
      { label }
    </Text>
    { children }
  </Box>
);

const PermitCard = ({
  permit,
  isActive,
  onSelect,
  onCopy,
  onRemove,
  pendingAction,
}: {
  permit: Permit;
  isActive: boolean;
  onSelect: (permit: Permit) => void;
  onCopy: (permit: Permit) => void;
  onRemove: (permit: Permit) => void;
  pendingAction: PendingAction;
}) => {
  const status = getStatus(permit);
  const handleSelect = React.useCallback(() => onSelect(permit), [ onSelect, permit ]);
  const handleCopy = React.useCallback(() => onCopy(permit), [ onCopy, permit ]);
  const handleRemove = React.useCallback(() => onRemove(permit), [ onRemove, permit ]);

  return (
    <Box borderWidth="1px" borderColor="border.divider" borderRadius="base" p={ 4 }>
      <Flex gap={ 3 } justifyContent="space-between" alignItems="flex-start" flexWrap="wrap">
        <Box minW={ 0 }>
          <HStack gap={ 2 } mb={ 2 } flexWrap="wrap">
            <Text fontWeight="600">{ permit.name || 'Unnamed permit' }</Text>
            <Badge colorPalette={ getPermitTypeColor(permit.type) }>
              { permit.type }
            </Badge>
            { isActive && <Badge colorPalette="green">active</Badge> }
            <Badge colorPalette={ getPermitStatusColor(status) }>
              { status }
            </Badge>
          </HStack>
          <Stack gap={ 1 } color="text.secondary" textStyle="sm">
            <Text>Hash: { shortHash(permit.hash) }</Text>
            <Text>Issuer: { shortHash(permit.issuer) }</Text>
            <Text>Recipient: { shortHash(permit.recipient) }</Text>
            <Text>Expires: { dayjs.unix(permit.expiration).format('lll') }</Text>
          </Stack>
        </Box>
        <HStack gap={ 2 } flexWrap="wrap" justifyContent="flex-end">
          <Button size="sm" variant="outline" onClick={ handleSelect } loading={ pendingAction === 'select' }>
            Select
          </Button>
          { permit.type === 'sharing' && (
            <Button size="sm" variant="outline" onClick={ handleCopy } loading={ pendingAction === 'copy' }>
              Copy share data
            </Button>
          ) }
          <Button size="sm" variant="outline" colorPalette="red" onClick={ handleRemove } loading={ pendingAction === 'remove' }>
            Remove
          </Button>
        </HStack>
      </Flex>
    </Box>
  );
};

const PermitsPage = () => {
  const { client, isSupported } = useCofhe();
  const wallet = useWallet({ source: 'Header' });
  const { account, permits, activePermitHash, address, selectPermit, removePermit } = useCofhePermits();

  const [ selfName, setSelfName ] = React.useState('Explorer self permit');
  const [ sharingName, setSharingName ] = React.useState('Explorer shared permit');
  const [ recipient, setRecipient ] = React.useState('');
  const [ importValue, setImportValue ] = React.useState('');
  const [ pendingAction, setPendingAction ] = React.useState<PendingAction>();

  const runAction = React.useCallback(async(action: Exclude<PendingAction, undefined>, callback: () => Promise<void> | void) => {
    setPendingAction(action);
    try {
      await callback();
    } catch (error) {
      toaster.create({
        type: 'error',
        title: 'Permit action failed',
        description: getErrorMessage(error),
      });
    } finally {
      setPendingAction(undefined);
    }
  }, []);

  const handleCreateSelf = React.useCallback(() => runAction('self', async() => {
    if (!address) {
      throw new Error('Connect your wallet first.');
    }

    await client.permits.createSelf({
      issuer: address,
      name: selfName,
      expiration: getExpiration(),
    });

    toaster.create({ type: 'success', title: 'Self permit created' });
  }), [ address, client.permits, runAction, selfName ]);

  const handleCreateSharing = React.useCallback(() => runAction('sharing', async() => {
    if (!address) {
      throw new Error('Connect your wallet first.');
    }

    if (!isAddress(recipient)) {
      throw new Error('Recipient must be a valid EVM address.');
    }

    await client.permits.createSharing({
      issuer: address,
      recipient,
      name: sharingName,
      expiration: getExpiration(),
    });

    toaster.create({ type: 'success', title: 'Sharing permit created' });
  }), [ address, client.permits, recipient, runAction, sharingName ]);

  const handleImport = React.useCallback(() => runAction('import', async() => {
    await client.permits.importShared(importValue);
    setImportValue('');
    toaster.create({ type: 'success', title: 'Shared permit imported' });
  }), [ client.permits, importValue, runAction ]);

  const handleCopy = React.useCallback((permit: Permit) => runAction('copy', async() => {
    await navigator.clipboard.writeText(client.permits.export(permit));
    toaster.create({ type: 'success', title: 'Share data copied' });
  }), [ client.permits, runAction ]);

  const handleSelect = React.useCallback((permit: Permit) => runAction('select', () => {
    selectPermit(permit);
    toaster.create({ type: 'success', title: 'Active permit selected' });
  }), [ runAction, selectPermit ]);

  const handleRemove = React.useCallback((permit: Permit) => runAction('remove', () => {
    removePermit(permit);
    toaster.create({ type: 'success', title: 'Permit removed' });
  }), [ removePermit, runAction ]);

  const handleSelfNameChange = React.useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setSelfName(event.target.value);
  }, []);

  const handleSharingNameChange = React.useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setSharingName(event.target.value);
  }, []);

  const handleRecipientChange = React.useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setRecipient(event.target.value);
  }, []);

  const handleImportValueChange = React.useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setImportValue(event.target.value);
  }, []);

  const content = (() => {
    if (!isSupported) {
      return (
        <Box borderWidth="1px" borderColor="border.divider" borderRadius="base" p={ 4 }>
          CoFHE is not configured for this network yet.
        </Box>
      );
    }

    if (!account.isConnected) {
      return (
        <Box borderWidth="1px" borderColor="border.divider" borderRadius="base" p={ 4 }>
          <Text mb={ 4 }>Connect MetaMask to create and manage local decryption permits.</Text>
          <Button onClick={ wallet.connect } loading={ wallet.isOpen || wallet.isReconnecting }>
            Connect wallet
          </Button>
        </Box>
      );
    }

    return (
      <Stack gap={ 6 }>
        <Grid templateColumns={{ base: '1fr', lg: 'repeat(3, minmax(0, 1fr))' }} gap={ 4 }>
          <Stack gap={ 4 } borderWidth="1px" borderColor="border.divider" borderRadius="base" p={ 4 }>
            <Text fontWeight="600">Self permit</Text>
            <Field label="Permit name">
              <Input value={ selfName } onChange={ handleSelfNameChange }/>
            </Field>
            <Button onClick={ handleCreateSelf } loading={ pendingAction === 'self' }>
              Create self permit
            </Button>
          </Stack>

          <Stack gap={ 4 } borderWidth="1px" borderColor="border.divider" borderRadius="base" p={ 4 }>
            <Text fontWeight="600">Sharing permit</Text>
            <Field label="Permit name">
              <Input value={ sharingName } onChange={ handleSharingNameChange }/>
            </Field>
            <Field label="Recipient address">
              <Input value={ recipient } onChange={ handleRecipientChange } placeholder="0x..."/>
            </Field>
            <Button onClick={ handleCreateSharing } loading={ pendingAction === 'sharing' }>
              Create sharing permit
            </Button>
          </Stack>

          <Stack gap={ 4 } borderWidth="1px" borderColor="border.divider" borderRadius="base" p={ 4 }>
            <Text fontWeight="600">Import shared permit</Text>
            <Field label="Shared permit JSON">
              <Textarea value={ importValue } onChange={ handleImportValueChange } minH="132px" placeholder="{ ... }"/>
            </Field>
            <Button onClick={ handleImport } loading={ pendingAction === 'import' } disabled={ !importValue.trim() }>
              Import permit
            </Button>
          </Stack>
        </Grid>

        <Stack gap={ 3 }>
          <Text fontWeight="600">Permits</Text>
          { permits.length === 0 ? (
            <Box borderWidth="1px" borderColor="border.divider" borderRadius="base" p={ 4 } color="text.secondary">
              No permits stored for this wallet on this chain.
            </Box>
          ) : permits.map((permit) => (
            <PermitCard
              key={ permit.hash }
              permit={ permit }
              isActive={ permit.hash === activePermitHash }
              onSelect={ handleSelect }
              onCopy={ handleCopy }
              onRemove={ handleRemove }
              pendingAction={ pendingAction }
            />
          )) }
        </Stack>
      </Stack>
    );
  })();

  return (
    <>
      <PageTitle title="Confidential permits"/>
      <AccountPageDescription>
        Create, import, select, and share local CoFHE permits for decrypting confidential data in the explorer.
      </AccountPageDescription>
      { content }
    </>
  );
};

export default PermitsPage;
