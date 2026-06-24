import { json } from '@remix-run/node';
import { prismaByCompany } from '~/utils/db.server';

export const loader = async () => {
  const tdgCompanyId = process.env.TDG_COMPANY_ID;
  const tdgProjectId = process.env.TDG_PROJECT_ID;
  try {
    const rejectedData = await prismaByCompany(tdgCompanyId).dynamicContent.findMany({
      where: {
        key: 'REJECTED_REASON',
        project: {
          id: tdgProjectId,
        },
      },
      include: {
        project: true,
      },
    });
    const rejectReasonsWithLanguages = rejectedData.reduce(
      (acc, reason) => {
        const { EN, ZH, BM } = reason.content;
        return {
          EN: [...(acc.EN || []), ...Object.values(EN)],
          ZH: [...(acc.ZH || []), ...Object.values(ZH)],
          BM: [...(acc.BM || []), ...Object.values(BM)],
        };
      },
      { EN: [], ZH: [], BM: [] }
    );
    return json(rejectReasonsWithLanguages);
  } catch (error) {
    console.error('Error loading dynamic content:', error);
    return json({ error: 'Failed to load dynamic content' }, { status: 500 });
  }
};
