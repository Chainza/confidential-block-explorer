// SPDX-License-Identifier: LicenseRef-Blockscout

import type { NextPage } from 'next';
import dynamic from 'next/dynamic';
import React from 'react';

import PageNextJs from 'nextjs/PageNextJs';

const Permits = dynamic(() => import('client/features/confidential/pages/permits/Permits'), { ssr: false });

const Page: NextPage = () => {
  return (
    <PageNextJs pathname="/account/permits">
      <Permits/>
    </PageNextJs>
  );
};

export default Page;

export { base as getServerSideProps } from 'nextjs/getServerSideProps/main';
