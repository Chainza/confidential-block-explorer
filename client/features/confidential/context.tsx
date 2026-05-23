// SPDX-License-Identifier: LicenseRef-Blockscout

import type { CofheClient } from '@cofhe/sdk';
import { createCofheClient } from '@cofhe/sdk/web';
import React from 'react';
import { usePublicClient, useWalletClient } from 'wagmi';

import { cofheConfig, isCofheSupported } from './config';

type CofheContextValue = {
  client: CofheClient;
  isSupported: boolean;
};

const client = createCofheClient(cofheConfig);

const CofheContext = React.createContext<CofheContextValue>({
  client,
  isSupported: isCofheSupported,
});

interface Props {
  children: React.ReactNode;
}

export const CofheProvider = ({ children }: Props) => {
  const { data: walletClient } = useWalletClient();
  const publicClient = usePublicClient({ chainId: walletClient?.chain.id });

  React.useEffect(() => {
    if (!isCofheSupported || !publicClient || !walletClient) {
      client.disconnect();
      return;
    }

    client.connect(
      publicClient as Parameters<typeof client.connect>[0],
      walletClient as Parameters<typeof client.connect>[1],
    ).catch(() => undefined);
  }, [ publicClient, walletClient ]);

  const value = React.useMemo(() => ({
    client,
    isSupported: isCofheSupported,
  }), []);

  return (
    <CofheContext.Provider value={ value }>
      { children }
    </CofheContext.Provider>
  );
};

export const useCofhe = () => React.useContext(CofheContext);
