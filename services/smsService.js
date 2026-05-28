const axios = require('axios');

const sendLocalSMS = async (userPhone, orderData) => {
    // 1. Format number (Ensures 077... becomes 9477...)
    let formattedPhone = userPhone.trim();
    if (formattedPhone.startsWith('0')) {
        formattedPhone = '94' + formattedPhone.substring(1);
    } else if (formattedPhone.startsWith('+94')) {
        formattedPhone = formattedPhone.replace('+94', '94');
    }

    // 2. Build the detailed message body
    let messageBody = `☕ The Tavern: Order Confirmed!\n\n`;

    // Check if there are items and loop through them
    if (orderData.items && Array.isArray(orderData.items) && orderData.items.length > 0) {
        orderData.items.forEach(item => {
            messageBody += `${item.name} x${item.quantity}: Rs.${item.price * item.quantity}\n`;
        });
    } else {
        messageBody += `Order Received!\n`;
    }

    messageBody += `\nSubtotal: Rs.${orderData.subtotal || orderData.total}`;
    messageBody += `\nTotal: Rs.${orderData.total}`;
    messageBody += `\n\nThank you for choosing The Tavern!`;

    // 3. Send via Notify.lk API
    try {
        const response = await axios.post('https://app.notify.lk/api/v1/send', {
            user_id: 31484, 
            api_key: 'MV8eJKx0qNw7hCqvp01n', 
            sender_id: 'NotifyDEMO', 
            to: formattedPhone, 
            message: messageBody
        });

        // This will show in your VS Code terminal
        console.log("--- SMS GATEWAY RESPONSE ---");
        console.log("Status:", response.data.status);
        console.log("Message:", response.data.message);
        
        
        return response.data;
    } catch (error) {
        console.error("--- SMS ERROR ---");
        if (error.response) {
            // The server responded with a code (like 401 or 400)
            console.error("Data:", error.response.data);
        } else {
            // Something else happened (like no internet)
            console.error("Error:", error.message);
        }
    }



    const sendLocalSMS = async (userPhone, orderData) => {
    console.log("☎️ SMS SERVICE STARTED for:", userPhone); // Add this line
    // ... rest of your code
};

module.exports = { sendLocalSMS };