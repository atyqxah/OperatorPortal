import { TokenAction, TokenType, TokenV } from '@prisma/client';
import {
  PosLajuTokenResponse,
  posLajuCreateOrderResponse,
} from '~/types/order';
import { prismaByCompany } from '~/utils/db.server';

export async function setPosLajuToken(companyId: string): Promise<TokenV> {
  const clientId = process.env.POS_LAJU_CLIENT_ID;
  const clientSecret = process.env.POS_LAJU_CLIENT_SECRET;
  const posLajuGetTokenUrl = process.env.POS_LAJU_GET_TOKEN_URL;

  if (!clientId || !clientSecret || !posLajuGetTokenUrl) {
    throw new Error(
      'Missing POS_LAJU_CLIENT_ID or POS_LAJU_CLIENT_SECRET or POS_LAJU_GET_TOKEN_URL env vars'
    );
  }

  const body = {
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
  };

  const res = await fetch(posLajuGetTokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(
      `Pos Laju token request failed ${res.status} ${res.statusText}: ${text}`
    );
  }

  const json = (await res.json()) as PosLajuTokenResponse;

  if (!json.access_token || !json.expires_in) {
    throw new Error('Invalid token response from Pos Laju');
  }

  const expiresAt = Date.now() + json.expires_in * 1000;

  const tokenV = await prismaByCompany(companyId).tokenV.create({
    data: {
      token: json.access_token,
      tokenType: TokenType.FOREIGN,
      tokenAction: TokenAction.TOKEN,
      companyId,
      expiredAt: new Date(expiresAt),
    },
  });

  if (!tokenV) {
    throw new Error('Failed to save Pos Laju token to database');
  }

  return tokenV;
}

export async function getPosLajuToken(companyId: string): Promise<string> {
  let token = await prismaByCompany(companyId).tokenV.findFirst({
    where: {
      companyId,
      expiredAt: {
        gte: new Date(),
      },
      tokenType: TokenType.FOREIGN,
      deletedAt: null,
    },
    select: {
      token: true,
    },
  });

  if (!token?.token) {
    console.warn('No valid Pos Laju token found, will need to fetch a new one');
    token = await setPosLajuToken(companyId);
  }

  return token.token;
}

export async function createPosLajuOrder(
  token: string,
  orderData: any
): Promise<posLajuCreateOrderResponse> {
  const posLajuCreateOrderUrl = process.env.POS_LAJU_CREATE_ORDER_URL;

  if (!posLajuCreateOrderUrl) {
    throw new Error('Missing POS_LAJU_CREATE_ORDER_URL env var');
  }

  try {
    const res = await fetch(posLajuCreateOrderUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(orderData),
    });

    const text = await res.text();
    let responseBody: any;
    try {
      responseBody = JSON.parse(text);
    } catch {
      responseBody = text;
    }

    if (!res.ok) {
      throw new Error(
        `${typeof responseBody === 'string' ? responseBody : `${responseBody.message}, ${responseBody.code}, ${responseBody.reason}`}`
      );
    }

    return responseBody.data;
  } catch (error) {
    console.error('Error creating Pos Laju order:', error);
    throw new Error(
      `Failed to create single order: ${error instanceof Error ? error.message : ''}`
    );
  }
}
