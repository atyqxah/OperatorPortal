import { ActionFunctionArgs, json } from '@remix-run/node';
import JSZip from 'jszip';

import authenticator from '../../../services/authenticator';
import { getSession } from '../../../session';

export const action = async ({ request }: ActionFunctionArgs) => {
  const session = await getSession(request.headers.get('Cookie'));
  const isAuthenticated = authenticator.isAuthenticated(session);

  if (!isAuthenticated) {
    return json({ message: 'Not authenticated', success: false }, { status: 401 });
  }

  if (request.method !== 'POST') {
    return json({ message: 'Method not allowed' }, { status: 405 });
  }

  try {
    const body = await request.json();
    const { urls, format, zipFilename } = body;

    // Check if this is a bulk download request
    if (urls && Array.isArray(urls)) {
      const zip = new JSZip();
      let successCount = 0;
      let failureCount = 0;

      // Process each URL and add to zip
      for (const { url, filename } of urls) {
        try {
          const response = await fetch(url);

          if (!response.ok) {
            failureCount++;
            continue;
          }

          const buffer = await response.arrayBuffer();

          zip.file(filename, buffer);
          successCount++;
        } catch (error) {
          console.error(`❌ Error processing ${filename}:`, error);
          failureCount++;
        }
      }

      if (successCount === 0) {
        return json({ message: 'No files could be processed' }, { status: 500 });
      }

      // Generate the zip file
      const zipBuffer = await zip.generateAsync({ type: 'arraybuffer' });
      return new Response(zipBuffer, {
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': `attachment; filename="${zipFilename || `waybills_${format}_${Date.now()}.zip`}"`,
          'Content-Length': zipBuffer.byteLength.toString(),
        },
      });
    } else {
      // Handle single file download (backward compatibility)
      const { url, filename } = body;

      if (!url) {
        console.log('❌ URL is required');
        return json({ message: 'URL is required' }, { status: 400 });
      }

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`Failed to fetch file: ${response.statusText}`);
      }

      const buffer = await response.arrayBuffer();

      return new Response(buffer, {
        headers: {
          'Content-Type':
            response.headers.get('Content-Type') || 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Content-Length': buffer.byteLength.toString(),
        },
      });
    }
  } catch (error) {
    console.error('❌ Error processing waybills:', error);
    return json(
      { message: 'Failed to process waybill files', error: error },
      { status: 500 }
    );
  }
};
