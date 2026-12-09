/**
 * @file server.js
 * @description Server entry point that initializes the database connection and starts the Express application.
 */

const http = require('http');
const app = require('./app');
const { attachRealtime } = require('./services/realtime.service');
const connectDB = require('./config/db');
const env = require('./config/env');

async function cleanAdelOdaData() {
  try {
    const {
      User,
      Notification,
      Schedule,
      SlotChangeRequest,
      ExtraHoursRequest,
      GraduationPlan,
      MandatoryRemovalRequest,
      CourseEnrollment,
      Wallet,
      WalletTransaction,
      EmailLog,
    } = require('./models');

    const student = await User.findOne({ email: 'adel.oda@student.guc.edu.eg' });
    if (student) {
      const studentId = student._id;
      await Promise.all([
        Notification.deleteMany({
          $or: [
            { recipient: studentId },
            { 'related.id': studentId },
            { message: { $regex: /adel oda/i } },
            { title: { $regex: /adel oda/i } },
          ],
        }),
        Schedule.deleteMany({ student: studentId }),
        SlotChangeRequest.deleteMany({ student: studentId }),
        ExtraHoursRequest.deleteMany({ student: studentId }),
        GraduationPlan.deleteMany({ student: studentId }),
        MandatoryRemovalRequest.deleteMany({ student: studentId }),
        CourseEnrollment.deleteMany({ student: studentId }),
        Wallet.deleteMany({ student: studentId }),
        WalletTransaction.deleteMany({ student: studentId }),
        EmailLog.deleteMany({
          $or: [{ user: studentId }, { recipientEmail: 'adel.oda@student.guc.edu.eg' }],
        }),
        User.deleteOne({ _id: studentId }),
      ]);
    }
  } catch (err) {
    // Non-blocking cleanup
  }
}

// Establish database connection, clean any legacy Adel Oda seed, then start the server
connectDB()
  .then(async () => {
    await cleanAdelOdaData();
    const server = http.createServer(app);
    attachRealtime(server);
    server.listen(env.port, () => console.log(`API on :${env.port}`));
  })
  .catch((err) => { console.error(err); process.exit(1); });
