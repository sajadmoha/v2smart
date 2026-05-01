const mongoose = require('mongoose');
const { FarmModel, AlarmEventModel, HistoryModel } = require('./server/models'); // adjust path if needed

async function check() {
  await mongoose.connect('mongodb://localhost:27017/sahara_db');
  const farms = await FarmModel.find({}).lean();
  const alarms = await AlarmEventModel.find({ status: 'Active' }).lean();
  
  const filteredFarmsContext = farms.map(f => {
      if (f.type === 'vnc') {
          return { [f.name]: f.connectionStatus === 'connected' ? '🟢 Online' : '🔴 Offline' };
      }
      const hasAlarms = f.houses?.some(h => h.alarms?.length > 0);
      const isDisconnected = f.connectionStatus !== 'connected';
      if (!hasAlarms && !isDisconnected) {
          return { [f.name]: "✅ مستقرة وكامل الحظائر سليمة" };
      }
      return {
          "اسم المزرعة": f.name,
          "الحالة": isDisconnected ? '🔴 مقطوعة' : '⚠️ تنبيهات نشطة',
          "آخر_تحديث": f.lastUpdate,
          "الحظائر_المتأثرة": f.houses?.filter(h => h.alarms?.length > 0 || h.temp > h.setpoint + 2).map(h => ({
              "الحظيرة": h.name,
              "الحرارة": `${h.temp}/${h.setpoint}`,
              "النافق": h.deadBirdCount,
              "التنبيهات": h.alarms?.join('، ')
          }))
      };
  });
  
  const str1 = JSON.stringify(filteredFarmsContext);
  const str2 = JSON.stringify(alarms);
  console.log("Farms JSON length:", str1.length);
  console.log("Alarms length:", alarms.length, "String length:", str2.length);
  process.exit(0);
}
check();
