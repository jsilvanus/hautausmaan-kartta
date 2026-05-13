import struct

# Path to the JPEG file
jpeg_path = r'c:\Users\jsilv\Code\hautausmaan-kartta\hautausmaa-kartta-v1-image.jpg'

with open(jpeg_path, 'rb') as f:
    # Read the JPEG file
    data = f.read()

# Find SOF (Start of Frame) marker
# JPEG markers start with 0xFF followed by a marker byte
# SOF markers are 0xFFC0-0xFFC9 (various SOF types)

i = 0
width = None
height = None

while i < len(data) - 8:
    # Look for marker start (0xFF)
    if data[i] == 0xFF:
        marker_type = data[i + 1]
        
        # Check if this is a SOF marker (0xC0-0xC9, but typically 0xC0 for baseline)
        if 0xC0 <= marker_type <= 0xC9 and marker_type != 0xC4 and marker_type != 0xC8:
            # This is a SOF marker
            # Skip the 0xFF and marker byte (2 bytes)
            # Next 2 bytes are the length of the segment
            length = struct.unpack('>H', data[i+2:i+4])[0]
            
            # Precision is 1 byte at i+4
            precision = data[i + 4]
            
            # Height is 2 bytes at i+5
            height = struct.unpack('>H', data[i+5:i+7])[0]
            
            # Width is 2 bytes at i+7
            width = struct.unpack('>H', data[i+7:i+9])[0]
            
            break
        
        # Move to next marker
        i += 2
    else:
        i += 1

if width and height:
    print(f"Width: {width}, Height: {height}")
else:
    print("Could not find SOF marker in JPEG file")
