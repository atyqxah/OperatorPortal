import { json } from '@remix-run/node';
import { useLoaderData } from '@remix-run/react';

import { getBrands } from '../controller/brand';

// SEO metadata
export const meta = () => {
  return [{ title: 'Brands' }, { name: 'description', content: 'Welcome to Remix!' }];
};

// backend
export async function loader() {
  console.log('backend logic hidden from user');
  console.log('fetching api');

  const data = await getBrands('0b54dfd3-5e69-48eb-a3f6-2a6f2bc34060');
  return json(data);
}

// frontend
export default function Page() {
  const data = useLoaderData();

  return (
    <div className="pb-5 pe-5">
      <h1>Brands</h1>
      <ul>
        {data?.map(item => (
          <li key={item.id}>
            <span>{item.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
