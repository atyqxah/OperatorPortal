export function validateOrderReceiver(order: any): string[] {
  const errors: string[] = [];

  // Validate companyUser
  if (!order?.companyUser?.name || typeof order.companyUser.name !== 'string') {
    errors.push('companyUser.name is required (string)');
  }
  if (order?.companyUser?.phone !== null && typeof order.companyUser.phone !== 'string') {
    errors.push('companyUser.phone must be a string if provided');
  }
  if (order?.companyUser?.email !== null && typeof order.companyUser.email !== 'string') {
    errors.push('companyUser.email must be a string if provided');
  }

  // Validate address or addressSnapshot
  const addressObj = order?.address ?? order?.addressSnaphot;
  if (!addressObj || typeof addressObj !== 'object') {
    errors.push('address or addressSnapshot is required (object)');
  } else {
    if (!addressObj.name || typeof addressObj.name !== 'string') {
      errors.push('address.name is required (string)');
    }
    if (addressObj?.phone !== null && typeof addressObj.phone !== 'string') {
      errors.push('address.phone must be a string if provided');
    }
    if (!addressObj.line1 || typeof addressObj.line1 !== 'string') {
      errors.push('address.line1 is required (string)');
    }
    if (addressObj?.line2 !== null && typeof addressObj.line2 !== 'string') {
      errors.push('address.line2 must be a string if provided');
    }
    if (!addressObj.city || typeof addressObj.city !== 'string') {
      errors.push('address.city is required (string)');
    }
    if (!addressObj.state || typeof addressObj.state !== 'string') {
      errors.push('address.state is required (string)');
    }
    if (!addressObj.postcode || typeof addressObj.postcode !== 'string') {
      errors.push('address.postcode is required (string)');
    }
  }

  const companyUserPhone = order?.companyUser?.phone;
  const addressPhone = addressObj?.phone;
  if (
    (!companyUserPhone ||
      typeof companyUserPhone !== 'string' ||
      companyUserPhone.trim() === '') &&
    (!addressPhone || typeof addressPhone !== 'string' || addressPhone.trim() === '')
  ) {
    errors.push(
      'At least one phone number must exist in companyUser.phone or address.phone'
    );
  }

  // Validate orderItem array
  if (!Array.isArray(order?.orderItem) || order.orderItem.length === 0) {
    errors.push('orderItem must be a non-empty array');
  } else {
    order.orderItem.forEach((item: any, idx: number) => {
      if (!item?.shopItem?.name || typeof item.shopItem.name !== 'string') {
        errors.push(`orderItem[${idx}].shopItem.name is required (string)`);
      }
      if (item?.qty === undefined || Number.isNaN(item.qty)) {
        errors.push(`orderItem[${idx}].qty is required`);
      }
      if (item?.price === undefined || Number.isNaN(item.price)) {
        errors.push(`orderItem[${idx}].price is required`);
      }
    });
  }

  return errors;
}

export function validateCreateOrderPayload(body: any): string[] {
  const errors: string[] = [];

  // Top-level required fields
  if (!body || typeof body !== 'object') {
    return ['Body must be a JSON object'];
  }

  if (!body.companyId || typeof body.companyId !== 'string') {
    errors.push('companyId is required (string)');
  }

  if (!body.parentOrderId || typeof body.parentOrderId !== 'string') {
    errors.push('parentOrderId is required (string)');
  }

  if (
    body.childrenOrderIds !== undefined &&
    (!Array.isArray(body.childrenOrderIds) ||
      body.childrenOrderIds.length === 0 ||
      body.childrenOrderIds.some((id: any) => typeof id !== 'string' || id === null))
  ) {
    errors.push('childrenOrderIds must be a non-empty array of strings if provided');
  }

  if (!body.parcel_details || typeof body.parcel_details !== 'object') {
    errors.push('parcel_details is required (object)');
    return errors; // stop early; cannot go deeper
  }

  const p = body.parcel_details;
  const prefix = 'parcel_details';

  // Required parcel fields
  const numericFields: Array<keyof typeof p> = ['weight', 'length', 'width', 'height'];
  numericFields.forEach(f => {
    if (p[f] === undefined) {
      errors.push(`${prefix}.${String(f)} is required`);
    } else if (typeof p[f] !== 'number' || Number.isNaN(p[f])) {
      errors.push(`${prefix}.${String(f)} must be a number`);
    } else if (p[f] < 0) {
      errors.push(`${prefix}.${String(f)} must be >= 0`);
    }
  });

  // Optional: parcel_notes (string if present)
  if (p.parcel_notes !== undefined && typeof p.parcel_notes !== 'string') {
    errors.push(`${prefix}.parcel_notes must be a string if provided`);
  }

  // Optional: remark (string if present)
  if (p.remark !== undefined && typeof p.remark !== 'string') {
    errors.push(`${prefix}.remark must be a string if provided`);
  }

  if (body.isInsured !== undefined && typeof body.isInsured !== 'boolean') {
    errors.push('isInsured must be a boolean if provided');
  }

  if (body.isInsured) {
    if (body.insuranceAmount === undefined) {
      errors.push('insuranceAmount is required when isInsured is true');
    } else if (
      typeof body.insuranceAmount !== 'string' ||
      body.insuranceAmount.trim() === ''
    ) {
      errors.push('insuranceAmount must be a non-empty string');
    }
  }

  return errors;
}
