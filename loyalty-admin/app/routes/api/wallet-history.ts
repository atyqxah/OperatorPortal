import { WalletHistorySourceType, WalletOperation } from '@prisma/client';
import { ActionFunctionArgs, json } from '@remix-run/node';

import { getCustomerById } from '../../controller/customers.controller';
import configQueue from '../../rabbitmq/configQueue';
import rbmq1wayClient from '../../rabbitmq/rbmq1way';
import authenticator from '../../services/authenticator';
import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';

export const action = async ({ request }: ActionFunctionArgs) => {
  const session = await getSession(request.headers.get('Cookie'));
  const isAuthenticated = authenticator.isAuthenticated(session);
  if (!isAuthenticated) {
    return json({ message: 'Not authenticated' }, 401);
  }

  switch (request.method) {
    case 'POST': {
      try {
        const body = await request.json();
        let { companyId } = body;

        const requiredFields = [
          'value',
          'operation',
          'description',
          'comUserId',
          'companyId',
        ];
        if (!requiredFields.every(field => field in body)) {
          return json(
            {
              success: false,
              message: 'Missing required parameters',
            },
            400
          );
        }

        body.value = Number(body.value);

        if (!Object.values(WalletOperation).includes(body.operation)) {
          return json(
            {
              success: false,
              message: 'Invalid operation',
            },
            400
          );
        }

        if (body.value <= 0) {
          return json(
            {
              success: false,
              message: 'Invalid value',
            },
            400
          );
        }

        // GET USER
        const user = await getCustomerById(body.comUserId, companyId);
        if (!user) {
          return json(
            {
              success: false,
              message: 'User not found',
            },
            404
          );
        }

        // IF DEBIT, CHECK IF USER HAS ENOUGH BALANCE
        if (body.operation === WalletOperation.DEBIT) {
          if (user.totalUnitsBalance < body.value) {
            return json(
              {
                success: false,
                message: 'Insufficient balance',
              },
              400
            );
          }
        }

        const balance =
          body.operation === WalletOperation.CREDIT
            ? user.totalUnitsBalance + body.value
            : user.totalUnitsBalance - body.value;

        const params = {
          ...body,

          // DEFAULTS
          sourceType: WalletHistorySourceType.ADMIN,
          balance,
        };

        const res = await prismaByCompany(companyId).$transaction([
          prismaByCompany(companyId).walletHistory.create({
            data: params,
          }),
          prismaByCompany(companyId).companyUser.update({
            where: {
              id: body.comUserId,
            },
            data: {
              totalUnitsBalance: balance,
              totalUnitsEarnedLifetime: user.totalUnitsEarnedLifetime + body.value,
              totalUnitsEarnedLastCycle: user.totalUnitsEarnedLastCycle + body.value,
            },
          }),
        ]);

        const processComUserTierUpgradeQ = await rbmq1wayClient.publishToQueue(
          configQueue.queue.processComUserTierUpgradeQ,
          {
            companyId,
            comUserId: user.id,
          }
        );
        console.info('processComUserTierUpgradeQ:', processComUserTierUpgradeQ);

        return json(
          {
            success: true,
            data: res,
          },
          200
        );
      } catch (err) {
        console.error(err);
        return json(
          {
            success: false,
            message: 'Internal Error',
          },
          500
        );
      }
    }
  }
};
