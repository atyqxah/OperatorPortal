export function selectArrayToObjectTrue(_selectKeys: string[] = []) {
  const _obj: { [key: string]: boolean } = {};

  for (let index = 0; index < _selectKeys.length; index++) {
    _obj[_selectKeys[index]] = true;
  }

  return _obj;
}
