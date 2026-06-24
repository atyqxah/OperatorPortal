import { useSubmit } from '@remix-run/react';
import { Button, Form, Input, Modal } from 'antd';
import PropTypes from 'prop-types';

const AddCategoryModal = ({ isModalOpen, setIsModalOpen }) => {
  AddCategoryModal.propTypes = {
    isModalOpen: PropTypes.bool.isRequired,
    setIsModalOpen: PropTypes.func.isRequired,
  };

  const [form] = Form.useForm();
  const submit = useSubmit();

  const onFinish = values => {
    submit(values, { method: 'post', encType: 'application/json' });
    return form.resetFields();
  };

  return (
    <>
      <Modal
        closable={true}
        title={'Add Category'}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        okText=""
        cancelText=""
        footer={null}
      >
        <div>
          <Form name="add_warranty" onFinish={onFinish} layout="vertical" form={form}>
            <Form.Item
              name="name"
              rules={[
                {
                  required: true,
                  message: 'Required',
                },
              ]}
            >
              <Input type="text" />
            </Form.Item>

            <Button block size="large" type="primary" htmlType="submit">
              Submit
            </Button>
          </Form>
        </div>
      </Modal>
    </>
  );
};

export default AddCategoryModal;
