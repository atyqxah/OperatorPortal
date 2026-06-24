import { fetchPostcodeCityState } from '~/services/postcodeService';

export async function getStateCityByPostcode(companyId: string, postcode: string) {
  const result = await fetchPostcodeCityState(companyId, postcode);
  return result;
}
