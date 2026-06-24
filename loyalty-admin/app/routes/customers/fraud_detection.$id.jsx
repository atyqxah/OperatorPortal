import { useEffect, useState } from 'react';

import { json, redirect } from '@remix-run/node';
import { useLoaderData, useOutletContext } from '@remix-run/react';
import { Table } from 'antd';
import moment from 'moment';

import { usePermissionRedirect } from '../../hooks/usePermissionRedirect';
import authenticator from '../../services/authenticator';
import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';
import { sorterFunc } from '../../utils/helpers';
import { FraudcaseType } from '@prisma/client';

const { UserPermissionNames } = require('../../consts/permissions');
const ROUTE_NAME = 'Customer Fraud History';

// SEO metadata
export const meta = () => {
  return [{ title: ROUTE_NAME }, { name: ROUTE_NAME, content: `${ROUTE_NAME} list` }];
};

// backend
export async function loader({ params, request }) {
  const session = await getSession(request.headers.get('Cookie'));
  const isAuthenticated = authenticator.isAuthenticated(session);

  if (!isAuthenticated) {
    return redirect('/');
  }
  const companyId = session.get('companyId');
  const id = params.id;

  const url = new URL(request.url)
  const type = url.searchParams.get('type')

  const fraudCaseHistory = await prismaByCompany(companyId).fraudCaseHistory.findMany({
    where: {
      fraudCaseId: id,
    },
    include: {
      companyUser: {
        select: {
          name: true,
          phone: true,
        },
      },
    },
  });

  let mergedFraudCaseHistory = fraudCaseHistory;
  const mapUpdates = (updatedData) => {
    return new Map(updatedData.map(update => [update.id, update.changes]));
  };
  
  if (type === FraudcaseType.FREQUENT_CHANGE_DETAILS) {
    const updatedData = fraudCaseHistory.reduce((acc, item) => {
      try {
        const { current, updates: { values } } = JSON.parse(item.value);
        const changesArray = [];
  
        ["name", "email", "dob"].forEach(field => {
          if (current[field] !== values[field]) {
            let newValue = values[field];
            let oldValue = current[field];
      
            if (field === "dob") {
              newValue = newValue ? moment(newValue).format("DD/MM/YYYY") : newValue;
              oldValue = oldValue ? moment(oldValue).format("DD/MM/YYYY") : oldValue;
            }
      
            changesArray.push({ Item: field.charAt(0).toUpperCase() + field.slice(1), New: newValue, Old: oldValue });
          }
        });
  
        if (changesArray.length > 0) {
          acc.push({ id: item.id, changes: changesArray });
        }
      } catch (error) {
        console.error("Error parsing value for item", item.id, error);
      }
      return acc;
    }, []);
  
    const updatesMap = mapUpdates(updatedData);
  
    mergedFraudCaseHistory = fraudCaseHistory.map(item => ({
      ...item,
      updatedValue: updatesMap.get(item.id) || item.updatedValue
    }));
  
  } else if (type === FraudcaseType.HIGH_ACCUMULATED_RECEIPT_AMOUNT || type === FraudcaseType.DIFFERENT_RECEIPT_LOCATION) {
    const uniqueSourceIds = [...new Set(fraudCaseHistory.map(item => item.sourceId))];
    try {
      const receiptDataList = await prismaByCompany(companyId).receipt.findMany({
        where: { id: { in: uniqueSourceIds } },
        select: {
          id: true,
          invoiceNo: true,
          amount: type === FraudcaseType.HIGH_ACCUMULATED_RECEIPT_AMOUNT ? true : undefined
        }
      });
  
      const receiptMap = new Map(receiptDataList.map(receipt => [receipt.id, receipt]));
  
      const updatedData = fraudCaseHistory
        .map(item => {
          const receiptData = receiptMap.get(item.sourceId);
          if (!receiptData) return null;
  
          return {
            id: receiptData.id,
            changes: type === FraudcaseType.HIGH_ACCUMULATED_RECEIPT_AMOUNT
              ? { "Receipt No": receiptData.invoiceNo, "Amount": receiptData.amount }
              : { "Receipt No": receiptData.invoiceNo, "State": item.value }
          };
        })
        .filter(Boolean);
  
      const updatesMap = mapUpdates(updatedData);
  
      mergedFraudCaseHistory = fraudCaseHistory.map(item => ({
        ...item,
        updatedValue: updatesMap.get(item.sourceId) || item.updatedValue
      }));
    } catch (error) {
      console.error("Error fetching receipt data", error);
    }
  }else if (type === FraudcaseType.REPEATED_PURCHASE_ON_SAME_LOCATION_BY_SAME_USER) {
      const uniqueSourceIds = [...new Set(fraudCaseHistory.map(item => item.sourceId))];
      try {
        const receiptDataList = await prismaByCompany(companyId).receipt.findMany({
          where: { id: { in: uniqueSourceIds } },
          select: {
            id: true,
            invoiceNo: true,
            amount: true ,
            retailerId: true
          }
        });

        const retailerList = await prismaByCompany(companyId).retailer.findMany({
          where: { id: { in: receiptDataList.map(item => item.retailerId) } },
          select: {
            id: true,
            name: true
          }
        });

        const retailerMap = retailerList.reduce((acc, retailer) => {
          acc[retailer.id] = retailer.name;
          return acc;
        }, {});
        

        const receiptDataWithRetailer = receiptDataList.map(receipt => ({
          ...receipt,
          retailerName: retailerMap[receipt.retailerId] || 'Unknown'
        }));
    
        const receiptMap = new Map(receiptDataWithRetailer.map(receipt => [receipt.id, receipt]));
    
        const updatedData = fraudCaseHistory
          .map(item => {
            const receiptData = receiptMap.get(item.sourceId);
            if (!receiptData) return null;
    
            return {
              id: receiptData.id,
              changes:  { "Receipt No": receiptData.invoiceNo, "Store": receiptData.retailerName }
            };
          })
          .filter(Boolean);
    
        const updatesMap = mapUpdates(updatedData);
    
        mergedFraudCaseHistory = fraudCaseHistory.map(item => ({
          ...item,
          updatedValue: updatesMap.get(item.sourceId) || item.updatedValue
        }));
      } catch (error) {
        console.error("Error fetching receipt data", error);
      }
  }

  return json({
    historyData: mergedFraudCaseHistory,
    companyId,
    type
  })
}

export const fraudCaseHistoryHeaders = [
  {
    width: 100,
    title: 'Name',
    key: 'name',
    dataIndex: 'name',
  },
  {
    width: 100,
    title: 'Phone Number',
    key: 'phone',
    dataIndex: 'phone',
  },
  {
    width: 100,
    title: 'Source',
    key: 'source',
    dataIndex: 'source',
  },
  {
    width: 100,
    title: 'Value',
    key: 'value',
    render: (record) => {
      if (record.updatedValue?.length) {
        return (
          <ol>
            {record.updatedValue.map((change, index) => {
              const itemLabel = change.Item || 'Unknown';
              return (
                <li key={index}>
                  <strong>Item: </strong> {itemLabel}
                  <ul>
                    {Object.entries(change)
                      .filter(([key]) => key !== 'Item')
                      .map(([key, value]) => (
                        <li key={key}>
                          <strong>{key}: </strong> {value}
                        </li>
                      ))}
                  </ul>
                </li>
              );
            })}
          </ol>
        );
      } else if (record.updatedValue && typeof record.updatedValue === 'object') {
        return (
          <ul>
            {Object.entries(record.updatedValue).map(([key, value]) => (
              <li key={key}>
                <strong>{key}: </strong> {value}
              </li>
            ))}
          </ul>
        );
      }
      return record.value;
    }
  },
  {
    width: 100,
    type: 'date',
    title: 'Created Date',
    key: 'createdAt',
    dataIndex: 'createdAt',
  },
  {
    width: 100,
    type: 'date',
    title: 'Updated Date',
    key: 'updatedAt',
    dataIndex: 'updatedAt',
  },
];

// frontend
export default function CustomersPage() {
  const { permissions } = useOutletContext();
  const { historyData } = useLoaderData();
  const [historyRowsData, setHistoryRowsData] = useState({
    rows: [],
    columns: fraudCaseHistoryHeaders,
  });

  function isJSON(value) {
    if (typeof value !== 'string') return false; // JSON must be a string
    try {
      JSON.parse(value);
      return true;
    } catch (e) {
      return false;
    }
  }

  const formattedValue = item => {
    if (typeof item.value === 'object') {
      // If it's an object, stringify it
      return JSON.stringify(item.value);
    } else if (isJSON(item.value)) {
      // If it's a JSON string, keep it as is
      return item.value;
    } else {
      // Otherwise, treat it as plain text
      return item.value;
    }
  };

  useEffect(() => {
    const headerArr = [];
    const addSorter = fraudCaseHistoryHeaders.map(head => {
      headerArr.push(head.title);

      return {
        ...head,
        sorter: (a, b) => sorterFunc(a, b, head),
      };
    });

    if (historyData && historyData.length) {
      const historyList = historyData.map(item => {
        return {
          ...item,
          name: item.companyUser.name,
          phone: item.companyUser.phone,
          createdAt: moment(item.createdAt).format('DD/MM/YYYY'),
          updatedAt: moment(item.updatedAt).format('DD/MM/YYYY'),
          value: formattedValue(item),
        };
      });

      setHistoryRowsData({ rows: historyList, columns: addSorter });
    } else {
      setHistoryRowsData({ rows: [], columns: addSorter });
    }
  }, [historyData]);

  // Use the custom hook to handle permission check and redirection
  usePermissionRedirect(permissions, UserPermissionNames.CAN_VIEW_FRAUD_REPORT);

  // ClientOnly is a component that only renders on the client. (not SSR)
  return (
    <div className="p-3">
      <div>
        <h1>{ROUTE_NAME}</h1>
      </div>

      <div className="mt-4">
        <Table
          rowKey="id"
          columns={historyRowsData.columns}
          dataSource={historyRowsData.rows}
          scroll={{ x: 1000 }}
        />
      </div>
    </div>
  );
}
