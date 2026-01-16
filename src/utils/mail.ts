import nodemailer from 'nodemailer';

const EMAIL_SERVICE = import.meta.env.EMAIL_SERVICE;
const EMAIL_PASSWORD = import.meta.env.EMAIL_PASSWORD;
export const EMAIL_ACCOUNT = import.meta.env.EMAIL_ACCOUNT;

export const transporter = nodemailer.createTransport({
  service: EMAIL_SERVICE,
  auth: {
    user: EMAIL_ACCOUNT,
    pass: EMAIL_PASSWORD,
  },
});
