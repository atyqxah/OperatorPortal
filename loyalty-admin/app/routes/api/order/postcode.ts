import { json } from '@remix-run/node';
import { getStateCityByPostcode } from '~/controller/postcode';
import { getSession } from '~/session';

export async function action({ request }: any) {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  if (!companyId) {
    return json({ error: 'invalid_company' }, { status: 400 });
  }
  try {
    const body = await request.json();
    const postcode = (body?.postcode || body?.postCode || '').toString().trim();

    if (!postcode || postcode.length !== 5) {
      return json({ error: 'invalid_postcode' }, { status: 400 });
    }

    const result = await getStateCityByPostcode(companyId, postcode);

    return json({ success: true, data: result }, { status: 200 });
  } catch (err: any) {
    console.error('API /api/postcode error:', err);
    const status = err?.status || 500;
    return json(
      {
        success: false,
        message: err?.message || 'postcode_lookup_failed',
        detail: err?.payload || null,
      },
      { status }
    );
  }
}
