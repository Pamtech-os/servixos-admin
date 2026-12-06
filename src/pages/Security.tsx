import type { FC } from 'react';
import { motion } from 'framer-motion';
import { PageHeader } from '@/components/shared';
import TwoFactorCard from '@/components/security/TwoFactorCard';

const Security: FC = () => (
  <div className='space-y-6'>
    <PageHeader title='Security' subtitle='Protect your admin account' />
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1, duration: 0.4 }}
      className='max-w-3xl'
    >
      <TwoFactorCard />
    </motion.div>
  </div>
);

export default Security;
