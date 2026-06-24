import { Button, Modal } from 'antd';

const JsonFormatModal = ({
  isModalOpen,
  showModal,
  handleOk,
  handleCopy,
  jsonFormatExample,
  title,
}) => {
  return (
    <>
      <Button
        onClick={showModal}
        style={{ backgroundColor: '#FFC300', color: 'white', marginBottom: '5px' }}
      >
        {title}
      </Button>

      <Modal
        title="Example JSON Format"
        open={isModalOpen}
        onOk={handleOk}
        onCancel={handleOk}
        footer={[
          <Button key="copy" type="primary" onClick={handleCopy}>
            Copy Format
          </Button>,
        ]}
      >
        <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {JSON.stringify(jsonFormatExample, null, 2)}
        </div>
      </Modal>
    </>
  );
};

export default JsonFormatModal;
