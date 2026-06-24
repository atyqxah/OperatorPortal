import { Alert, Button, Modal, Table } from 'antd';
import { Form } from 'react-router-dom';

import JsonFormatModal from './JsonFormatModal';

const BulkRetailerUpload = ({
  openModalPreview,
  setOpenModalPreview,
  emptyRow,
  columnPreviewAddUser,
  csvData,
  openModal,
  setOpenModal,
  errorList,
  formRef,
  retailerUser,
  handleFileUpload,
  loading,
  handleClick,
  fileSelected,
  isModalFormatOpen,
  showModalFormat,
  handleOk,
  handleCopy,
  jsonFormatExample,
}) => {
  return (
    <div className="mx-5 my-3">
      <h3>Add Bulk Retailer Users</h3>

      {/* Restrictions and Guidelines */}
      <Alert
        message="Restrictions and Guidelines"
        description={
          <>
            <ul style={{ paddingLeft: '20px', margin: 0 }}>
              <li>Must provide a header for csv file</li>
              <li>Remove notes from the csv file if you are using sample csv template</li>
            </ul>
          </>
        }
        type="info"
        style={{ marginTop: '1rem' }}
        showIcon
      />

      {/* Modal for Retailer User Preview */}
      <Modal
        title="Retailer User Preview"
        open={openModalPreview}
        closable={true}
        footer={null}
        onCancel={() => setOpenModalPreview(false)}
        width="100%"
      >
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: '0.5rem',
            }}
          >
            <span style={{ color: 'red' }}>{emptyRow}</span>
            <a
              href={retailerUser}
              download="sample-add-retailer-user.csv"
              className="ml-3"
              target="_blank"
              rel="noreferrer"
            >
              Download Sample CSV File
            </a>
          </div>
          <Table columns={columnPreviewAddUser} dataSource={csvData} />
        </div>
      </Modal>

      {/* Modal for Duplicate Phone Number or Email */}
      <Modal
        title={
          <Alert
            message="Please Remove Duplicate phone number or email"
            type="error"
            showIcon
          />
        }
        open={openModal}
        closable={true}
        footer={null}
        onCancel={() => setOpenModal(false)}
      >
        <Table
          className="management-table"
          columns={[
            {
              title: 'Phone/Email',
              dataIndex: 'duplicateCodes',
              key: 'duplicateCodes',
            },
          ]}
          dataSource={errorList.map(each => ({
            key: each,
            duplicateCodes: each,
          }))}
        />
      </Modal>

      {/* Form for Uploading Bulk Retailer Users */}
      <Form
        ref={formRef}
        method="POST"
        encType="multipart/form-data"
        className="card p-5 mt-3"
      >
        <input type="hidden" name="formType" value="multiple" />

        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <a
            href={retailerUser}
            download="sample-add-retailer-user.csv"
            className="ml-3"
            target="_blank"
            rel="noreferrer"
          >
            Download Sample CSV File
          </a>

          <div>
            <JsonFormatModal
              isModalOpen={isModalFormatOpen}
              showModal={showModalFormat}
              handleOk={handleOk}
              handleCopy={handleCopy}
              jsonFormatExample={jsonFormatExample}
              title="Example JSON Format"
            />
          </div>
        </div>

        <label className="mt-4" htmlFor="image_url">
          Multiple Retailer User CSV File
        </label>
        <input
          required
          id="retailer-instance"
          type="file"
          accept=".csv"
          name="csv_file"
          className="custom-input"
          onChange={handleFileUpload}
        />

        <div className="mt-5 d-flex justify-content-between flex-wrap">
          <Button
            loading={loading}
            className="custom-md-button"
            htmlType="submit"
            onClick={handleClick}
            disabled={!fileSelected || !!emptyRow}
          >
            Submit
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default BulkRetailerUpload;
