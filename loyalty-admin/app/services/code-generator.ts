class UniqueCodeGenerator {
  generateRandomNumbers(
    quantity: number,
    codeLength: number,
    includeUpperCase: boolean,
    includeNumbers: boolean,
    includeSymbols: boolean,
    excludeCharacters: string | any[],
    allowDuplicates: boolean,
    prefix: string,
    suffix: string
  ) {
    const codes: string[] = [];

    for (let i = 0; i < quantity; i++) {
      let code = '';
      // eslint-disable-next-line no-constant-condition
      while (true) {
        code = '';

        // codeLength should consider prefix and suffix
        let totalLength = codeLength - prefix?.length - suffix?.length;

        for (let j = 0; j < totalLength; j++) {
          // Changed from 'quantity' to 'codeLength'
          let character: string;
          const randomChoice = Math.floor(Math.random() * 3);
          if (randomChoice === 0 && includeUpperCase) {
            const randomNum = Math.floor(Math.random() * 52);
            character = String.fromCharCode(randomNum + (randomNum < 26 ? 65 : 71));
          } else if (randomChoice === 1 && includeNumbers) {
            character = String.fromCharCode(Math.floor(Math.random() * 10) + 48);
          } else if (randomChoice === 2 && includeSymbols) {
            character = String.fromCharCode(Math.floor(Math.random() * 32) + 33);
          } else {
            character = String.fromCharCode(
              Math.floor(Math.random() * (122 - 97 + 1)) + 97
            );
          }

          if (excludeCharacters.indexOf(character) !== -1) {
            // if excludeCharacters is found, increment totalLength to try again
            totalLength++;
            continue;
          }

          code += character;
        }

        if (!allowDuplicates && codes.indexOf(code) !== -1) {
          continue;
        }

        break;
      }

      code = prefix + code + suffix;
      codes.push(code);
    }

    return codes;
  }
}

export default new UniqueCodeGenerator();
