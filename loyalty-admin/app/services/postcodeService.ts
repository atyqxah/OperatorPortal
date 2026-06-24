import { getPosLajuToken } from './posLajuService';

export async function fetchPostcodeCityState(companyId: string, postcode: string) {
  const posPostcodeUrl = process.env.POS_LAJU_POSTCODE_URL;

  const activeBearerToken = await getPosLajuToken(companyId);

  if (!posPostcodeUrl) {
    console.error('❌ Missing POS_LAJU_POSTCODE_URL env var');
    throw new Error('Missing POS_LAJU_POSTCODE_URL env var');
  }

  if (!activeBearerToken) {
    throw new Error('Missing required POS Laju authentication credentials');
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${activeBearerToken}`,
    };

    const requestBody = JSON.stringify({ postCode: postcode });

    const res = await fetch(posPostcodeUrl, {
      method: 'POST',
      headers,
      body: requestBody,
    });

    const text = await res.text();

    let payload: any;
    try {
      payload = JSON.parse(text);
      console.log('✅ Successfully parsed JSON response:', payload);
    } catch (parseError) {
      console.error('❌ Failed to parse POS Laju response as JSON:', parseError);
      payload = text;
    }

    if (!res.ok) {
      const errMsg =
        typeof payload === 'string' ? payload : JSON.stringify(payload || {});

      if (
        payload?.Exception &&
        payload.Exception.includes('Unauthorized application request')
      ) {
        console.error(
          '🔐 Authentication issue detected - check credentials and account registration'
        );
      }
      const err = new Error(`Postcode API error ${res.status}: ${errMsg}`);
      throw err;
    }

    const stateAndCity =
      payload?.resData?.StateAndCity || payload?.result || payload?.data || null;

    return stateAndCity;
  } catch (error) {
    console.error('💥 POS Laju postcode lookup error:', {
      postcode,
      timestamp: new Date().toISOString(),
    });

    throw error;
  }
}
