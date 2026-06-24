import { useState } from 'react';

import { EyeInvisibleOutlined, EyeOutlined } from '@ant-design/icons';
import { Button, Modal } from 'antd';
import { Form, useNavigate } from 'react-router-dom';

import JsonFormatModal from './JsonFormatModal';

const SingleRetailerUser = ({
  formRef,
  phoneNumber,
  setPhoneNumber,
  email,
  setEmail,
  isModalFormatOpen,
  showModalFormat,
  handleOk,
  handleCopy,
  jsonFormatExample,
  jsonPlaceholder,
  errorMessage,
  loading,
  handleSubmit,
  navigate,
}) => {
  const [showPassword, setShowPassword] = useState(false);
  return (
    <div style={{ paddingBottom: '1rem' }}>
      <div className="my-5">
        <div className="mx-5 my-3">
          <h3>Add A Retailer User</h3>
          <Form
            ref={formRef}
            method="POST"
            encType="multipart/form-data"
            className="card p-5"
          >
            <input type="hidden" name="formType" value="single" />

            <label htmlFor="name">
              Name <span style={{ color: 'red' }}>*</span>
            </label>
            <input
              required
              placeholder="Name"
              type="text"
              name="name"
              className="custom-input"
            />

            <label className="mt-3" htmlFor="phoneNumber">
              Phone Number
            </label>
            <input
              placeholder="Phone Number"
              type="number"
              name="phoneNumber"
              className="custom-input"
              min={0}
              value={phoneNumber}
              onChange={e => setPhoneNumber(e.target.value)}
            />

            <label htmlFor="email">Email</label>
            <input
              placeholder="Email"
              type="email"
              name="email"
              className="custom-input"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />

            <label htmlFor="password">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                placeholder="Password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                className="custom-input"
                required={!!email}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '40%',
                  border: 'none',
                  transform: 'translateY(-50%)',
                }}
              >
                {showPassword ? <EyeOutlined /> : <EyeInvisibleOutlined />}
              </button>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'end',
              }}
            >
              <div>
                <label htmlFor="profileInfo">Profile Info</label>
              </div>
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

            <textarea
              placeholder={jsonPlaceholder}
              type="profileInfo"
              name="profileInfo"
              className="custom-input"
              style={{ minHeight: '7rem' }}
            />

            {errorMessage && <div style={{ color: 'red' }}>{errorMessage}</div>}

            <div className="mt-5 d-flex justify-content-between flex-wrap">
              <Button
                loading={loading}
                className="custom-md-button"
                htmlType="submit"
                onClick={handleSubmit}
              >
                Submit
              </Button>
              <Button
                className="custom-md-button"
                type="button"
                onClick={() => navigate('/retailer')}
              >
                Cancel
              </Button>
            </div>
          </Form>
        </div>
      </div>
    </div>
  );
};

export default SingleRetailerUser;
