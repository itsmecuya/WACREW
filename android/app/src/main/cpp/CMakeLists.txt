cmake_minimum_required(VERSION 3.22.1)
project(wacrew_node_bridge LANGUAGES CXX)

# Scaffold JNI bridge untuk nodejs-mobile (libnode.so).
# Aktifkan hanya saat headers Node.js dan libnode.so per-ABI tersedia di:
#   android/third_party/libnode/include/node/node.h
#   android/third_party/libnode/${ANDROID_ABI}/libnode.so

set(LIBNODE_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../../../../third_party/libnode")
set(LIBNODE_INCLUDE "${LIBNODE_DIR}/include")
set(LIBNODE_SO "${LIBNODE_DIR}/${ANDROID_ABI}/libnode.so")

if(EXISTS "${LIBNODE_INCLUDE}/node/node.h" AND EXISTS "${LIBNODE_SO}")
    message(STATUS "[wacrew] Linking libnode.so for ABI=${ANDROID_ABI}")
    add_library(node SHARED IMPORTED)
    set_target_properties(node PROPERTIES IMPORTED_LOCATION "${LIBNODE_SO}")

    add_library(wacrew_node_bridge SHARED node_bridge.cpp)
    target_include_directories(wacrew_node_bridge PRIVATE "${LIBNODE_INCLUDE}")
    target_compile_definitions(wacrew_node_bridge PRIVATE WACREW_HAS_LIBNODE=1)
    target_link_libraries(wacrew_node_bridge node log)
else()
    message(WARNING "[wacrew] libnode.so/headers missing for ABI=${ANDROID_ABI}; building stub bridge that fails closed.")
    add_library(wacrew_node_bridge SHARED node_bridge.cpp)
    target_link_libraries(wacrew_node_bridge log)
endif()
