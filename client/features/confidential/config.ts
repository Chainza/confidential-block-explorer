// SPDX-License-Identifier: LicenseRef-Blockscout

import { getChainById } from '@cofhe/sdk/chains';
import { createCofheConfig } from '@cofhe/sdk/web';

import config from 'configs/app';

const blockscoutChainId = Number(config.chain.id);
const supportedChain = Number.isFinite(blockscoutChainId) ? getChainById(blockscoutChainId) : undefined;

export const isCofheSupported = Boolean(supportedChain);

export const cofheConfig = createCofheConfig({
  supportedChains: supportedChain ? [ supportedChain ] : [],
});
