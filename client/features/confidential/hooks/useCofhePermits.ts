// SPDX-License-Identifier: LicenseRef-Blockscout

import { PERMIT_STORE_DEFAULTS, PermitUtils, type Permit } from '@cofhe/sdk/permits';
import { useMemo, useSyncExternalStore } from 'react';

import useAccount from 'client/features/connect-wallet/hooks/useAccount';

import { useCofhe } from '../context';

export default function useCofhePermits() {
  const { client } = useCofhe();
  const account = useAccount();

  const snapshot = useSyncExternalStore(
    client.permits.subscribe,
    client.permits.getSnapshot,
    () => PERMIT_STORE_DEFAULTS,
  );

  const chainId = account.chainId;
  const address = account.address;

  const permits = useMemo(() => {
    if (!chainId || !address) {
      return [];
    }

    const serializedPermits = snapshot.permits[chainId]?.[address];

    return Object.values(serializedPermits ?? {})
      .filter((serialized): serialized is NonNullable<typeof serialized> => Boolean(serialized))
      .map((serialized) => PermitUtils.deserialize(serialized));
  }, [ address, chainId, snapshot.permits ]);

  const activePermitHash = chainId && address ? snapshot.activePermitHash[chainId]?.[address] : undefined;
  const activePermit = useMemo(() => {
    if (!activePermitHash) {
      return undefined;
    }

    return permits.find((permit) => permit.hash === activePermitHash);
  }, [ activePermitHash, permits ]);

  return {
    account,
    permits,
    activePermit,
    activePermitHash,
    chainId,
    address,
    selectPermit: (permit: Permit) => {
      if (!chainId || !address) {
        return;
      }

      client.permits.selectActivePermit(permit.hash, chainId, address);
    },
    removePermit: (permit: Permit) => {
      if (!chainId || !address) {
        return;
      }

      client.permits.removePermit(permit.hash, chainId, address);
    },
  };
}
