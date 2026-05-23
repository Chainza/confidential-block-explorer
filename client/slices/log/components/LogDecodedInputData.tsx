// SPDX-License-Identifier: LicenseRef-Blockscout

import type { AbiEvent } from 'abitype';
import React from 'react';

import type { DecodedInput } from 'client/slices/log/types/api';

import LogDecodedInputDataHeader from './LogDecodedInputDataHeader';
import LogDecodedInputDataTable from './LogDecodedInputDataTable';
interface Props {
  data: DecodedInput;
  eventAbi?: AbiEvent;
  isLoading?: boolean;
  rightSlot?: React.ReactNode;
}

const LogDecodedInputData = ({ data, eventAbi, isLoading, rightSlot }: Props) => {
  return (
    <>
      <LogDecodedInputDataHeader
        methodId={ data.method_id }
        methodCall={ data.method_call }
        isLoading={ isLoading }
        rightSlot={ rightSlot }
      />
      { data.parameters.length > 0 && <LogDecodedInputDataTable data={ data.parameters } eventAbi={ eventAbi } isLoading={ isLoading }/> }
    </>
  );
};

export default React.memo(LogDecodedInputData);
