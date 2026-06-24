import { useEffect } from 'react';

import { useNavigate } from '@remix-run/react';
import { Button, Result } from 'antd';

const FourOThree = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => {
      navigate(-2);
    }, 3000);

    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <Result
      status="403"
      title="403"
      subTitle="Sorry, you are not authorized to access this page."
      extra={
        <Button onClick={() => navigate(-2)} type="primary">
          Back Home
        </Button>
      }
    />
  );
};
export default FourOThree;
