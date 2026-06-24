import { Table } from 'antd';
import PropTypes from 'prop-types';

import { voucherSummaryHeaders } from '../utils/helpers';

const VoucherSummaryComponent = ({ voucherSummary }) => {
  VoucherSummaryComponent.propTypes = {
    voucherSummary: PropTypes.array,
  };

  // console.log('voucherSummary', voucherSummary)

  return (
    <div className={`mb-2`}>
      <Table
        columns={voucherSummaryHeaders}
        dataSource={
          voucherSummary
            ? voucherSummary.map((el, idx) => ({
                key: idx,
                type: el.type,
                allocation: el.allocation,
                total:
                  Number(el.remaining || 0) +
                  Number(el.used || 0) +
                  Number(el.reserved || 0),
                reserved: el.reserved,
                used: el.used,
                remaining: el.remaining,
              }))
            : []
        }
        bordered
        pagination={voucherSummary && voucherSummary.length > 10 ? true : false}
        mobileBreakPoint={768}
      />
    </div>
  );
};

export default VoucherSummaryComponent;
