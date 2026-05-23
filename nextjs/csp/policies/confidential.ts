// SPDX-License-Identifier: LicenseRef-Blockscout

import type CspDev from 'csp-dev';

export function confidential(): CspDev.DirectiveDescriptor {
  return {
    'connect-src': [
      'https://testnet-cofhe.fhenix.zone',
      'https://testnet-cofhe-vrf.fhenix.zone',
      'https://testnet-cofhe-tn.fhenix.zone',
    ],
  };
}
