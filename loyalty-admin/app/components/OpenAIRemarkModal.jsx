import { Modal } from 'antd';

const OpenAIRemarkModal = ({ title, isModalOpen, handleClose, selectedJson }) => (
  <Modal
    title={title ? title : `Open AI Remark & Additional Data`}
    open={isModalOpen}
    onCancel={handleClose}
    footer={null}
    width="80%"
    style={{ maxWidth: 800 }}
  >
    <div>
      <strong>Remark:</strong>
      <div
        style={{
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          fontSize: 14,
        }}
      >
        {Array.isArray(selectedJson?.remark)
          ? selectedJson.remark.length
            ? selectedJson.remark.map((item, idx) => `${idx + 1}. ${item}`).join('\n')
            : '-'
          : selectedJson?.remark || '-'}
      </div>
      <strong style={{ display: 'block', marginTop: 16 }}>Additional Data:</strong>
      <div
        style={{
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          fontSize: 14,
        }}
      >
        {selectedJson?.additionalData
          ? JSON.stringify(selectedJson.additionalData, null, 2)
          : '-'}
      </div>
    </div>
  </Modal>
);

export default OpenAIRemarkModal;
