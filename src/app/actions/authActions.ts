
'use server';

import { readDb } from '@/lib/db';
import { User, Classwork } from '@/utils/storage';
import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

export async function sendPasswordResetEmail(userId: string, userEmail: string) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS || process.env.EMAIL_PASS === 'your-app-password-goes-in-env.local') {
    console.error('Email credentials are not set in the environment variables.');
    return { success: false, message: 'Server is not configured to send emails. Please contact an administrator.' };
  }

  try {
    const users: User[] = await readDb('users');
    const user = users.find(u => u.id === userId && u.email === userEmail);

    if (!user) {
      return { success: false, message: 'No account found with that ID and email address.' };
    }

    const mailOptions = {
      from: `"AMS Portal" <${process.env.EMAIL_USER}>`,
      to: user.email,
      subject: 'Your Password for AMA Student Portal',
      text: `Hello ${user.name},\n\nYour password is: ${user.password}\n\nPlease keep it safe.\n\n- AMA Student Portal`,
      html: `<p>Hello <strong>${user.name}</strong>,</p><p>Your password is: <strong>${user.password}</strong></p><p>Please keep it safe.</p><p>- AMA Student Portal</p>`,
    };

    await transporter.sendMail(mailOptions);
    return { success: true, message: 'Your password has been sent to your email.' };
  } catch (error) {
    console.error('Error sending password reset email:', error);
    return { success: false, message: 'Failed to send password reset email.' };
  }
}

export async function sendClassworkNotificationEmail(studentEmails: string[], subjectName: string, classwork: Classwork) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS || studentEmails.length === 0) return;

  try {
    const dueDate = new Date(classwork.dueDate).toLocaleString();
    const mailOptions = {
      from: `"AMS Academic Alert" <${process.env.EMAIL_USER}>`,
      bcc: studentEmails.join(','),
      subject: `NEW TASK: ${classwork.title} [${subjectName}]`,
      html: `
        <div style="font-family: sans-serif; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
          <h2 style="color: #6D1B0A;">New Academic Task Assigned</h2>
          <p>Hi Student,</p>
          <p>Your instructor has posted a new <strong>${classwork.type.toUpperCase()}</strong> in <strong>${subjectName}</strong>.</p>
          <div style="background: #f9f9f9; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Task:</strong> ${classwork.title}</p>
            <p><strong>Deadline:</strong> ${dueDate}</p>
          </div>
          <p>Please log in to your dashboard to view the full instructions and submit your work.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="font-size: 10px; color: #999;">AMS:AMACC - Automated Academic Notification System</p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
  } catch (error) {
    console.error('Error sending classwork notification:', error);
  }
}

export async function sendSubmissionNotificationEmail(teacherEmail: string, studentName: string, taskTitle: string) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS || !teacherEmail) return;

  try {
    const mailOptions = {
      from: `"AMS Submission Alert" <${process.env.EMAIL_USER}>`,
      to: teacherEmail,
      subject: `SUBMISSION: ${studentName} - ${taskTitle}`,
      html: `
        <div style="font-family: sans-serif; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
          <h2 style="color: #14343A;">New Student Submission</h2>
          <p>Hello Instructor,</p>
          <p>Student <strong>${studentName}</strong> has just submitted their work for the task: <strong>${taskTitle}</strong>.</p>
          <p>You can now view and grade this submission in your Grading Console.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="font-size: 10px; color: #999;">AMS:AMACC - Automated Academic Notification System</p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
  } catch (error) {
    console.error('Error sending submission notification:', error);
  }
}
