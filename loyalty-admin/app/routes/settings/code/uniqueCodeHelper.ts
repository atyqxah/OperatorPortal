import type { TableHeader, Utils, WriteFile } from '../../../utils/helpers';

export const codesListHeaders = [
  {
    title: 'No',
    dataIndex: 'number',
    key: 'number',
  },
  {
    title: 'Code',
    dataIndex: 'code',
    key: 'code',
  },
  {
    title: 'Status',
    dataIndex: 'isScanned',
    key: 'isScanned',
  },

  {
    title: 'Scanned Date',
    dataIndex: 'scannedAt',
    key: 'scannedAt',
  },
];

interface CodeData {
  code: string;
  isScanned: boolean;
  scannedAt: string | null;
}

interface ProcessedCodeData {
  code: string;
  isScanned: string;
  scannedAt: string;
}

export const exportExcelSheet = (
  rowsData: CodeData[],
  excelExport: (
    prefix: string,
    data: ProcessedCodeData[],
    headers: string[][],
    columnConfig: TableHeader[]
  ) => void,
  utils: Utils,
  writeFile: WriteFile
) => {
  const downloadData = rowsData.map((code, idx) => {
    return {
      code: code.code,
      isScanned: code.isScanned ? 'Scanned' : 'Available',
      scannedAt: code.scannedAt ? new Date(code.scannedAt).toLocaleDateString() : '-',
    };
  });

  excelExport(
    'unique-codes-',
    downloadData,
    [codesListHeaders.filter(each => each.title !== 'No').map(header => header.title)],
    codesListHeaders.filter(each => each.title !== 'No')
  );
};

export const queryCodeHeaders = [
  {
    title: 'User ID',
    dataIndex: 'comUserId',
    key: 'comUserId',
  },
  {
    title: 'Code',
    dataIndex: 'code',
    key: 'code',
  },
  {
    title: 'Status',
    dataIndex: 'isScanned',
    key: 'isScanned',
  },
  {
    title: 'Generated Date',
    dataIndex: 'createdAt',
    key: 'createdAt',
  },
  {
    title: 'Scanned Date',
    dataIndex: 'scannedAt',
    key: 'scannedAt',
  },
  {
    title: 'Batch Name',
    dataIndex: 'batchName',
    key: 'batchName',
  },
  {
    title: 'SKU',
    dataIndex: 'skuName',
    key: 'skuName',
  },
];
