import { useEffect, useRef, useState } from 'react';

import {
  unstable_composeUploadHandlers as composeUploadHandlers,
  unstable_createMemoryUploadHandler as createMemoryUploadHandler,
  json,
  unstable_parseMultipartFormData as parseMultipartFormData,
} from '@remix-run/node';
import {
  Form,
  useActionData,
  useLoaderData,
  useNavigate,
  useOutletContext,
} from '@remix-run/react';
import { Alert, Button, message } from 'antd';

import { usePermissionRedirect } from '../../hooks/usePermissionRedirect';
import { getSession } from '../../session';
import { s3UploadPublicHandler } from '../../utils/aws.server';
import { prismaByCompany } from '../../utils/db.server';
import { currency, languageArr, status } from '../../utils/helpers';
import { logActivity } from '../../utils/userActivity';

const { UserPermissionNames } = require('../../consts/permissions');

export const loader = async ({ request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');

  const searchParams = new URL(request.url).searchParams;
  // Access the pointshopId parameter from the searchParams object
  const pointshopId = searchParams.get('pointshopId');

  try {
    const rewards = await prismaByCompany(companyId).reward.findMany({
      where: {
        companyId,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const shopItemData = pointshopId
      ? await prismaByCompany(companyId).shopItem.findUnique({
          where: {
            id: pointshopId,
          },
          include: {
            categories: {
              select: {
                categoryId: true,
                shopItemId: true,
              },
            },
          },
        })
      : null;

    // console.log('shopItemData', shopItemData)

    const shopItems = await prismaByCompany(companyId).shopItem.findMany({
      where: {
        companyId,
      },
      select: {
        rewardId: true,
        id: true,
      },
    });

    const filerRewards = rewards.filter(reward => {
      const isExist = shopItems.find(item => item.rewardId === reward.id);
      if (!isExist || isExist.rewardId === shopItemData?.rewardId) {
        return reward;
      }
    });

    const categories = await prismaByCompany(companyId).category.findMany({
      where: {
        companyId,
      },
    });

    return {
      success: true,
      data: filerRewards,
      categories,
      companyId: companyId,
      shopItemData: shopItemData,
    };
  } catch (error) {
    return {
      success: false,
      data: [],
      companyId: companyId,
      error: error.message,
      shopItemData: null,
    };
  }
};

export const action = async ({ request }) => {
  // console.log('request hit here ----')
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');

  switch (request.method) {
    case 'POST': {
      try {
        const key = `${companyId}/pointshop/`;
        const uploadHandler = composeUploadHandlers(
          (file, options) => {
            if (
              (file?.name === 'tr_image_url' && file?.filename) ||
              (file?.name === 'image_url' && file?.filename)
            ) {
              return s3UploadPublicHandler(file, { key: key });
            }
          }, // Pass key to s3UploadHandler
          createMemoryUploadHandler()
        );

        const formData = await parseMultipartFormData(request, uploadHandler);

        const shopItemData = await prismaByCompany(companyId).shopItem.findUnique({
          where: {
            id: formData.get('id'),
          },
        });

        const lang = formData.get('language');
        const categoryIds = [];
        const translation = {
          [lang]: {
            tr_image_url: '',
            tr_name: '',
            tr_descriptionTnc: '',
          },
        };
        const infoMapData = {};
        formData.forEach((value, key) => {
          // console.log(`Field ------: ${key}, Value: ${value}`)
          if (key === 'categoryId') {
            categoryIds.push(value);
          }

          if (key === 'image_url') {
            if (typeof value === 'string') {
              // console.log('hit here image_url', value)
              formData.set('image_url', value);
            } else {
              formData.set('image_url', shopItemData?.image_url);
            }
          }
          // this is saving for translation object
          if (key === 'tr_image_url') {
            if (typeof value === 'string') {
              // console.log('hit here tr_image_url', value)
              translation[lang].tr_image_url = value;
            } else {
              formData.set('tr_image_url', '');
            }
          }
          if (key === 'tr_name') {
            translation[lang].tr_name = value;
          }
          if (key === 'tr_descriptionTnc') {
            translation[lang].tr_descriptionTnc = value;
          }

          // this is to handle info object
          if (key.includes('info-')) {
            const infoKey = key.split('info-')[1];
            infoMapData[infoKey] = value;
          }
        });

        if (!categoryIds.length) {
          return json({
            success: false,
            data: null,
            error: 'Please select category',
          });
        }

        if (!translation[lang].tr_image_url) {
          if (!shopItemData?.translation?.[lang]) {
            // if change language and did not upload the image for translation
            translation[lang].tr_image_url =
              shopItemData?.translation?.[shopItemData.language]?.tr_image_url || '';
          } else {
            // did not change the image url
            translation[lang].tr_image_url =
              shopItemData?.translation?.[lang]?.tr_image_url || '';
          }
        }

        const isActive = formData.get('status') === 'true' ? true : false;
        const resData = await prismaByCompany(companyId).shopItem.update({
          where: {
            id: formData.get('id'),
          },
          data: {
            itemId: formData.get('itemId'),
            language: formData.get('language'),
            name: formData.get('name'),
            image_url: formData.get('image_url'),
            descriptionTnc: formData.get('descriptionTnc'),
            currency: formData.get('currency'),
            priceValue: formData.get('priceValue'),
            rewardId: formData.get('rewardId'),
            isActive: isActive,
            info: infoMapData,
            companyId: companyId,
            translation: lang != 'EN' ? translation : null,
          },
        });

        await prismaByCompany(companyId).categoriesOnShopItem.deleteMany({
          where: {
            shopItemId: formData.get('id'),
          },
        });

        categoryIds.map(async catId => {
          await prismaByCompany(companyId).categoriesOnShopItem.create({
            data: {
              categoryId: catId,
              shopItemId: resData.id,
            },
          });
        });
        // console.log('formData1', formData1)

        return json({ success: true, data: resData });
        // Rest of your code...
      } catch (error) {
        console.error('Error handling file upload:', error);
        return json({ success: false, data: null, error: 'Upload failed' });
      }
    }
  }
};

const AddPointShopItem = () => {
  const { permissions } = useOutletContext();
  const navigate = useNavigate();
  const actionData = useActionData();
  const loaderData = useLoaderData();
  const formRef = useRef();

  const [language, setLanguage] = useState('');
  const [imageUrls, setImageUrls] = useState({
    image_url: '',
    tr_image_url: '',
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!loaderData) return;
    if (loaderData.shopItemData) {
      const { shopItemData } = loaderData;
      const formInput = formRef.current.elements;

      setLanguage(shopItemData.language);
      setImageUrls({
        ...imageUrls,
        image_url: shopItemData.image_url,
        tr_image_url:
          shopItemData.translation?.[shopItemData.language]?.tr_image_url || '',
      });
      if (shopItemData.categories.length) {
        shopItemData.categories.forEach(cat => {
          formInput['categoryId'].value = cat.categoryId;
        });
      }

      formInput['id'].defaultValue = shopItemData.id;
      formInput['name'].defaultValue = shopItemData.name || '';
      formInput['itemId'].defaultValue = shopItemData.itemId || '';
      formInput['descriptionTnc'].defaultValue = shopItemData.descriptionTnc || '';
      formInput['priceValue'].defaultValue = shopItemData.priceValue || '';
      if (shopItemData.info) {
        formInput['info-unit_of_measurement'].defaultValue =
          shopItemData.info.unit_of_measurement || '';
      }

      if (shopItemData.translation) {
        formInput['tr_name'].defaultValue =
          shopItemData.translation[shopItemData.language].tr_name || '';
        formInput['tr_descriptionTnc'].defaultValue =
          shopItemData.translation[shopItemData.language].tr_descriptionTnc || '';
      }
    }
  }, [loaderData]);

  // console.log('loaderData', loaderData)

  useEffect(() => {
    if (!actionData) return;
    if (actionData.success) {
      message.success('Point Shop Updated Successfully');
      const activityMessage = `Point Shop Item Updated Successfully at Pointshop Page.`;
      const metaData = {
        sourceId: actionData.data.id,
        sourceName: actionData.data.name,
        sourceType: 'Update Point Shop Item',
      };

      logActivity(activityMessage, metaData);
    } else if (!actionData.success) {
      message.error('Something went wrong');
      console.error('Error:', actionData.error);
    }
  }, [actionData]);

  const handleClick = () => {
    setLoading(true);
    if (actionData) {
      setLoading(false);
    }

    setTimeout(() => {
      setLoading(false);
    }, 3000);
  };

  usePermissionRedirect(permissions, UserPermissionNames.CAN_EDIT_POINT_SHOP);

  return (
    <div className="my-5">
      <div className="mx-5 my-3">
        <h3>Update PointShop Item</h3>

        {loaderData?.data.length ? null : (
          <Alert type="error" message="You don't have reward for this shop item" banner />
        )}
        <Form
          ref={formRef}
          method="POST"
          encType="multipart/form-data"
          className="card p-5"
        >
          <label htmlFor="categoryId">Category <span style={{ color: 'red' }}>*</span></label>
          {loaderData?.categories.map((cat, idx) => (
            <div key={idx}>
              <input
                type="checkbox"
                id={'categoryId'}
                name={'categoryId'}
                value={cat.id}
                defaultChecked={loaderData?.shopItemData?.categories.some(
                  c => c.categoryId === cat.id
                )} // Checking if the category is in shopItemData.categories
              />
              <label className="mx-2" htmlFor={'size'}>
                {cat.name}
              </label>
            </div>
          ))}

          <input type="text" name="id" className="custom-input display-none" />

          <label className="mt-3" htmlFor="itemId">
            Product ID <span style={{ color: 'red' }}>*</span>
          </label>
          <input
            required
            placeholder="Item ID"
            type="text"
            name="itemId"
            className="custom-input"
          />

          <label htmlFor="name">Name <span style={{ color: 'red' }}>*</span></label>
          <input
            required
            placeholder="Name"
            type="text"
            name="name"
            className="custom-input"
          />

          <label htmlFor="info">Unit of Measurement <span style={{ color: 'red' }}>*</span></label>
          <input
            required
            placeholder="Unit of Measurement (eg. 12pcs, 5sachets ...)"
            type="text"
            name="info-unit_of_measurement"
            className="custom-input"
          />

          <label htmlFor="currency">Currency <span style={{ color: 'red' }}>*</span></label>
          <select
            required
            name="currency"
            className="custom-input"
            defaultValue={loaderData?.shopItemData?.currency}
          >
            {currency.map((curr, idx) => (
              <option key={idx} value={curr}>
                {curr}
              </option>
            ))}
          </select>

          <label htmlFor="priceValue">Points for redemption <span style={{ color: 'red' }}>*</span></label>
          <input
            required
            type="number"
            placeholder="Price Value"
            name="priceValue"
            className="custom-input"
          />

          <label htmlFor="rewardId">Reward <span style={{ color: 'red' }}>*</span></label>
          <select
            required
            placeholder="Reward ID"
            name="rewardId"
            className="custom-input"
            defaultValue={loaderData?.shopItemData?.rewardId}
            readOnly={true}
          >
            {loaderData?.data.map((reward, idx) => (
              <option key={idx} value={reward.id}>
                {reward.name}
              </option>
            ))}
          </select>

          <label htmlFor="descriptionTnc">Item Description</label>
          <textarea
            type="text"
            placeholder="Item Description"
            name="descriptionTnc"
            className="custom-input"
          />

          <label htmlFor="status">Status <span style={{ color: 'red' }}>*</span></label>
          <select
            required
            name="status"
            className="custom-input"
            defaultValue={String(loaderData?.shopItemData?.isActive)}
          >
            {status.map((curr, idx) => (
              <option key={idx} value={String(curr.key)}>
                {curr.label}
              </option>
            ))}
          </select>

          <label htmlFor="image_url">Item Image</label>
          <input
            id="point-shop-item-input"
            type="file"
            accept="image/png, image/jpeg, image/jpg"
            name="image_url"
            className="custom-input"
          />

          {imageUrls.image_url ? (
            <div>
              <img className="image-5rem-contain" src={imageUrls.image_url} alt="" />
            </div>
          ) : null}

          <label htmlFor="language">Want to add Another Language for Item details? <span style={{ color: 'red' }}>*</span></label>
          <select
            required
            name="language"
            className="mb-3 width-100percent"
            onChange={e => setLanguage(e.target.value)}
            defaultValue={loaderData?.shopItemData?.language}
          >
            {languageArr.map((lang, idx) => (
              <option key={idx} value={lang}>
                {lang}
              </option>
            ))}
          </select>

          {language === 'EN' ? null : (
            <>
              <label htmlFor="name"> {language} Name</label>
              <input
                placeholder="Name"
                type="text"
                name="tr_name"
                className="custom-input"
                required
              />

              <label htmlFor="descriptionTnc"> {language} Item Description</label>
              <textarea
                type="number"
                placeholder="Item Description"
                name="tr_descriptionTnc"
                className="custom-input"
              />

              <label htmlFor=""> {language} File </label>
              <input
                id="point-shop-item-input"
                type="file"
                accept="image/png, image/jpeg, image/jpg"
                name="tr_image_url"
                className="custom-input"
              />

              {imageUrls.tr_image_url ? (
                <div>
                  <img
                    className="image-5rem-contain"
                    src={imageUrls.tr_image_url}
                    alt=""
                  />
                </div>
              ) : null}
            </>
          )}

          <div className="mt-5 d-flex justify-content-between flex-wrap">
            <Button
              loading={loading}
              className="custom-md-button"
              htmlType="submit"
              disabled={!loaderData?.data.length}
              onClick={handleClick}
            >
              Submit
            </Button>
            <Button
              className="custom-md-button"
              type="button"
              onClick={() => navigate('/settings/pointshop?status=all')}
            >
              Cancel
            </Button>
          </div>
        </Form>
      </div>
    </div>
  );
};

export default AddPointShopItem;
